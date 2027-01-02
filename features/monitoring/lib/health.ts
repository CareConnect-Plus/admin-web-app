import type { HealthPoint } from "@/features/monitoring/types";
import { formatHour, formatNumber } from "@/lib/format";

/** The charts name five moments: both ends of the day and every quarter. */
const CHART_MARKS = 5;
const MINUTE_MS = 60_000;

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

/**
 * The evenly spaced moments under a chart, as times in ms: five, or fewer soon
 * after a restart. Never more than there are readings or minutes, so that no
 * label repeats and every error bar has readings.
 */
export function timeMarks(series: readonly HealthPoint[]): number[] {
    if (series.length === 0) return [];
    const start = Date.parse(series[0].at);
    const end = Date.parse(series[series.length - 1].at);
    const minutes = Math.floor((end - start) / MINUTE_MS);
    const count = Math.min(CHART_MARKS, series.length, minutes + 1);
    if (count < 2) return [start];
    const step = (end - start) / (count - 1);
    return Array.from({ length: count }, (_, i) => start + i * step);
}

export const responsePoints = (
    series: readonly HealthPoint[],
): ResponsePoint[] =>
    series.map(point => ({
        at: Date.parse(point.at),
        responseMs: point.averageResponseMs,
    }));

/** A reading with a gap on both sides, which a line cannot show. */
export const isAlone = (points: readonly ResponsePoint[], index: number) =>
    points[index]?.responseMs != null &&
    points[index - 1]?.responseMs == null &&
    points[index + 1]?.responseMs == null;

/** The mean error rate, weighted by requests. Null with no data. */
export function meanErrorRate(series: readonly HealthPoint[]): number | null {
    let requests = 0;
    let total = 0;
    for (const point of series) {
        const value = point.errorRatePercent;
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
        groups[Math.min(nearest, marks.length - 1)].push(point);
    }
    return marks.map((mark, i) => ({
        key: String(mark),
        label: formatHour(new Date(mark)),
        errorRatePercent: meanErrorRate(groups[i]),
    }));
}
