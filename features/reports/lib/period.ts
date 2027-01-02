import {
    addDays,
    differenceInCalendarDays,
    format,
    isValid,
    parseISO,
} from "date-fns";

import { toIsoDate } from "@/lib/format";

/** A span of whole calendar days, both ends included, as ISO dates. */
export type DateWindow = { from: string; to: string };

/** The Satisfaction rating presets (spec 0014). */
export type RatingRange = "7d" | "30d" | "quarter" | "custom";

export const RATING_RANGES: { value: RatingRange; label: string }[] = [
    { value: "7d", label: "Last 7 days" },
    { value: "30d", label: "Last 30 days" },
    { value: "quarter", label: "Last 90 days" },
    { value: "custom", label: "Custom" },
];

/** The Operational & care Date Range options (spec 0014). */
export type ReportPeriod = "weekly" | "monthly" | "quarterly";

export const REPORT_PERIODS: { value: ReportPeriod; label: string }[] = [
    { value: "weekly", label: "Last 7 days" },
    { value: "monthly", label: "Last 30 days" },
    { value: "quarterly", label: "Last 90 days" },
];

/*
 * How many days each choice covers, ending today (spec 0014 AC-2). The values
 * keep their first names, such as `quarter`, so saved links still work.
 */
const RANGE_DAYS: Record<Exclude<RatingRange, "custom">, number> = {
    "7d": 7,
    "30d": 30,
    quarter: 90,
};

const PERIOD_DAYS: Record<ReportPeriod, number> = {
    weekly: 7,
    monthly: 30,
    quarterly: 90,
};

const toIso = (date: Date) => format(date, "yyyy-MM-dd");

/** Today as an ISO date in Lagos. */
export function today() {
    return toIsoDate(new Date());
}

/** The `days` long window that ends on `end`. */
export function lastDays(days: number, end: string = today()): DateWindow {
    return { from: toIso(addDays(parseISO(end), 1 - days)), to: end };
}

/** The longest custom range Satisfaction rating asks for (spec 0014 AC-3). */
const MAX_RATING_DAYS = 365;

/** True when a range is longer than Satisfaction rating allows. */
export const isTooLong = (window: DateWindow) =>
    lengthOf(window) > MAX_RATING_DAYS;

/**
 * The window a Satisfaction rating preset covers. Custom uses `custom`, or the
 * last 14 days when a link has none or one that is too long.
 */
export function windowForRange(
    range: RatingRange,
    custom: DateWindow | null,
    end: string = today(),
): DateWindow {
    if (range === "custom")
        return custom && !isTooLong(custom) ? custom : lastDays(14, end);
    return lastDays(RANGE_DAYS[range], end);
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar day, so "2026-13-45" is refused. */
const isDay = (value: string) =>
    ISO_DAY.test(value) && isValid(parseISO(value));

/** A custom range from the URL, or null when it is missing or malformed. */
export function customWindow(
    from: string | null,
    to: string | null,
): DateWindow | null {
    if (!from || !to || !isDay(from) || !isDay(to)) return null;
    if (from > to || to > today()) return null;
    return { from, to };
}

/** The window an Operational & care period covers. */
export function windowForPeriod(
    period: ReportPeriod,
    end: string = today(),
): DateWindow {
    return lastDays(PERIOD_DAYS[period], end);
}

/** The window of the same length just before `window`, for "vs. prior period". */
export function priorWindow(window: DateWindow): DateWindow {
    const length = lengthOf(window);
    return lastDays(length, toIso(addDays(parseISO(window.from), -1)));
}

/** The number of days in `window`, both ends included. */
export function lengthOf(window: DateWindow) {
    return (
        differenceInCalendarDays(parseISO(window.to), parseISO(window.from)) + 1
    );
}

/** Every day in `window`, oldest first. */
export function daysIn(window: DateWindow): string[] {
    const start = parseISO(window.from);
    return Array.from({ length: lengthOf(window) }, (_, i) =>
        toIso(addDays(start, i)),
    );
}

/** True when the ISO day `day` falls inside `window`. */
export function inWindow(day: string, window: DateWindow) {
    return day >= window.from && day <= window.to;
}

/** The ISO day `days` before `end`. */
export function daysAgo(days: number, end: string = today()) {
    return toIso(addDays(parseISO(end), -days));
}
