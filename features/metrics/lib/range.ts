import { format, parseISO } from "date-fns";
import { enGB } from "date-fns/locale";

import {
    lastDays,
    lengthOf,
    today,
    type DateWindow,
} from "@/features/reports/lib/period";
import { formatDate } from "@/lib/format";

/** The Date Range choices (spec 0023). */
export type MetricsRange = "daily" | "weekly" | "monthly" | "custom";

export const METRICS_RANGES: { value: MetricsRange; label: string }[] = [
    { value: "daily", label: "Daily" },
    { value: "weekly", label: "Weekly" },
    { value: "monthly", label: "Monthly" },
    { value: "custom", label: "Custom" },
];

/** The metrics endpoint answers for 2 years at most. */
export const MAX_DAYS = 730;

/** The same end day, with the start moved up when the range is too long. */
export function capped(window: DateWindow): DateWindow {
    return lengthOf(window) > MAX_DAYS ? lastDays(MAX_DAYS, window.to) : window;
}

/** The days a choice covers. ASSUMED: weekly rolls, monthly is month to date. */
export function windowForMetrics(
    range: MetricsRange,
    custom: DateWindow | null,
    end: string = today(),
): DateWindow {
    if (range === "daily") return { from: end, to: end };
    if (range === "weekly") return lastDays(7, end);
    if (range === "custom" && custom) return capped(custom);
    return { from: `${end.slice(0, 7)}-01`, to: end };
}

/** "December 2026" for the month, else the first and last day. */
export function windowLabel(range: MetricsRange, window: DateWindow) {
    if (range === "monthly") {
        return format(parseISO(window.from), "MMMM yyyy", { locale: enGB });
    }
    if (window.from === window.to) return formatDate(window.from);
    return `${formatDate(window.from)} to ${formatDate(window.to)}`;
}

/** What each change is compared with: the same number of days just before. */
export function comparedWith(window: DateWindow) {
    const days = lengthOf(window);
    return days === 1 ? "vs previous day" : `vs previous ${days} days`;
}

/** The supporting lines that change with the range. */
export const RANGE_COPY: Record<
    MetricsRange,
    { visits: string; newTenants: string }
> = {
    daily: {
        visits: "Daily completed care visits",
        newTenants: "Organizations onboarded today",
    },
    weekly: {
        visits: "Weekly completed care visits",
        newTenants: "Organizations onboarded this week",
    },
    monthly: {
        visits: "Monthly completed care visits",
        newTenants: "Organizations onboarded this month",
    },
    custom: {
        visits: "Completed care visits",
        newTenants: "Organizations onboarded in this period",
    },
};
