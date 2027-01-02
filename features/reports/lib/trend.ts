import { daysIn, type DateWindow } from "@/features/reports/lib/period";
import type { TrendPoint } from "@/features/reports/types";

export type RatingPoint = {
    /** ISO day. */
    date: string;
    /** The day of the month, for the x axis. */
    tick: string;
    /** The day's average rating, or null on a day with no ratings. */
    average: number | null;
    /** How many ratings the day's average is made of. */
    count: number;
};

/** Every day in `window`, with the API's ratings on the days that have any. */
export function ratingSeries(
    window: DateWindow,
    trend: readonly TrendPoint[],
): RatingPoint[] {
    const byDay = new Map(trend.map(point => [point.date, point]));
    return daysIn(window).map(date => {
        const point = byDay.get(date);
        return {
            date,
            tick: String(Number(date.slice(8))),
            average: point?.averageRating ?? null,
            count: point?.ratedVisits ?? 0,
        };
    });
}

const roundTo1 = (value: number) => Math.round(value * 10) / 10;

/**
 * An average as every part of the page shows it: 4.35 is "4.4". `toFixed`
 * alone gives "4.3", which would not match the change (spec 0014 AC-4).
 */
export const formatRating = (value: number) => roundTo1(value).toFixed(1);

/** The change between the two averages as shown, or null without both. */
export const ratingChange = (now: number | null, before: number | null) =>
    now === null || before === null
        ? null
        : roundTo1(roundTo1(now) - roundTo1(before));
