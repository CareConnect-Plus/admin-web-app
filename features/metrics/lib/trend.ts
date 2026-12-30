import { format, parseISO } from "date-fns";
import { enGB } from "date-fns/locale";

import type { VisitTrendPoint } from "@/features/metrics/types";
import {
    daysIn,
    lengthOf,
    type DateWindow,
} from "@/features/reports/lib/period";
import { formatDate } from "@/lib/format";

/** One bar: a day, a week or a month of completed visits. */
export type TrendBar = {
    key: string;
    /** Under the bar. */
    label: string;
    /** The days the bar covers, for the hover card and the hidden table. */
    span: string;
    visits: number;
};

const dayMonth = (day: string) =>
    format(parseISO(day), "d MMM", { locale: enGB });

const spanOf = (from: string, to: string) =>
    from === to ? formatDate(from) : `${formatDate(from)} to ${formatDate(to)}`;

/** Which bar a day belongs to, and that bar's label. */
function groupOf(
    day: string,
    index: number,
    length: number,
    weeksOfMonth: boolean,
): { key: string; label?: string } {
    if (weeksOfMonth) {
        // Days 29 to 31 stay in Week 4, as the Figma draws four weeks.
        const week = Math.min(4, Math.ceil(Number(day.slice(8)) / 7));
        return { key: `week-${week}`, label: `Week ${week}` };
    }
    if (length <= 10) return { key: day };
    if (length <= 70) return { key: `span-${Math.floor(index / 7)}` };
    return {
        key: day.slice(0, 7),
        label: format(parseISO(day), "MMM yy", { locale: enGB }),
    };
}

/**
 * Adds the daily counts up into bars: a day each for up to 10 days, a week
 * each for up to 10 weeks, then a month each. `weeksOfMonth` gives Week 1 to
 * Week 4 instead. A day the server leaves out counts as 0.
 */
export function trendBars(
    points: readonly VisitTrendPoint[],
    window: DateWindow,
    weeksOfMonth = false,
): TrendBar[] {
    const visitsOn = new Map(points.map(point => [point.date, point.visits]));
    const length = lengthOf(window);
    const groups = new Map<
        string,
        { label?: string; days: string[]; visits: number }
    >();

    daysIn(window).forEach((day, index) => {
        const { key, label } = groupOf(day, index, length, weeksOfMonth);
        const group = groups.get(key) ?? { label, days: [], visits: 0 };
        group.days.push(day);
        group.visits += visitsOn.get(day) ?? 0;
        groups.set(key, group);
    });

    return [...groups].map(([key, { label, days, visits }]) => ({
        key,
        label: label ?? dayMonth(days[0]),
        span: spanOf(days[0], days[days.length - 1]),
        visits,
    }));
}

/** Six evenly spaced, round scale marks from 0 to at least `max`. */
export function scaleMarks(max: number): number[] {
    const rough = Math.max(max, 1) / 5;
    const power = 10 ** Math.floor(Math.log10(rough));
    const factor = [1, 2, 4, 5, 10].find(f => f * power >= rough) ?? 10;
    // Visits are whole, so the marks never go below steps of 1.
    const step = Math.max(1, factor * power);
    return [0, 1, 2, 3, 4, 5].map(mark => mark * step);
}
