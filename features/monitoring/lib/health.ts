import type { HealthPoint, JobQueue } from "@/features/monitoring/types";
import { formatHour, formatNumber } from "@/lib/format";

/** The charts name five moments: both ends of the day and every quarter. */
const CHART_MARKS = 5;

export type ResponsePoint = { at: number; responseMs: number | null };
export type ErrorBar = {
    key: string;
    label: string;
    errorRatePercent: number | null;
};

/** "99.98%", or "2.0%" with at least one decimal. */
export function percentText(value: number, minDigits = 0) {
    const digits = value.toFixed(2).replace(/\.?0+$/, "");
    const decimals = digits.split(".")[1]?.length ?? 0;
    return `${value.toFixed(Math.max(minDigits, decimals))}%`;
}

export const msText = (value: number) => `${formatNumber(Math.round(value))}ms`;

/** "+0.01%", "−12ms" or "0%". */
export function changeText(value: number, unit: "%" | "ms") {
    const sign = value > 0 ? "+" : value < 0 ? "−" : "";
    return `${sign}${formatNumber(Math.abs(value))}${unit}`;
}

/** `steps` even, round scale steps from 0 to at least `highest`. */
export function chartMarks(highest: number, steps: number): number[] {
    const rough = Math.max(highest, 0.1) / steps;
    const power = 10 ** Math.floor(Math.log10(rough));
    // The small allowance keeps 0.5 at 0.5 despite floating point.
    const factor = [1, 2, 5, 10].find(f => f * power >= rough * 0.9999) ?? 10;
    return Array.from({ length: steps + 1 }, (_, mark) =>
        Number((mark * factor * power).toPrecision(6)),
    );
}

/** The five evenly spaced moments under a chart, as times in ms. */
export function timeMarks(series: readonly HealthPoint[]): number[] {
    if (series.length === 0) return [];
    const start = Date.parse(series[0].at);
    const end = Date.parse(series[series.length - 1].at);
    if (start === end) return [start];
    const step = (end - start) / (CHART_MARKS - 1);
    return Array.from({ length: CHART_MARKS }, (_, i) => start + i * step);
}

export const responsePoints = (
    series: readonly HealthPoint[],
): ResponsePoint[] =>
    series.map(point => ({
        at: Date.parse(point.at),
        responseMs: point.averageResponseMs,
    }));

/** The mean response over the series, weighted by requests. Null with no data. */
export function meanOf(
    series: readonly HealthPoint[],
    field: "averageResponseMs" | "errorRatePercent",
): number | null {
    let requests = 0;
    let total = 0;
    for (const point of series) {
        const value = point[field];
        if (value === null) continue;
        requests += point.requests;
        total += value * point.requests;
    }
    return requests === 0 ? null : total / requests;
}

/** One bar for each marked moment: the error rate of the requests nearest it. */
export function errorBars(series: readonly HealthPoint[]): ErrorBar[] {
    const marks = timeMarks(series);
    const groups = marks.map((): HealthPoint[] => []);
    const step = marks.length > 1 ? marks[1] - marks[0] : 1;
    for (const point of series) {
        const nearest = Math.round((Date.parse(point.at) - marks[0]) / step);
        groups[nearest].push(point);
    }
    return marks.map((mark, i) => ({
        key: String(mark),
        label: formatHour(new Date(mark)),
        errorRatePercent: meanOf(groups[i], "errorRatePercent"),
    }));
}

/** ASSUMED: the failed jobs limit applies to each queue, not to their total. */
export const isQueueCritical = (queue: JobQueue, maxFailedJobs: number) =>
    queue.failed > maxFailedJobs;
