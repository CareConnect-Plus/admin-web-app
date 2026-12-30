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

/** The words that change with the range. Monthly is the Figma's wording. */
export const RANGE_COPY: Record<
    MetricsRange,
    {
        /** After the change: "+6.4% vs last month". */
        versus: string;
        visits: string;
        newTenants: string;
        activeUsers: { label: string; hint: string };
    }
> = {
    daily: {
        versus: "vs yesterday",
        visits: "Daily completed care visits",
        newTenants: "Organizations onboarded today",
        activeUsers: {
            label: "Platform DAU",
            hint: "Daily Active Users (all roles combined)",
        },
    },
    weekly: {
        versus: "vs last week",
        visits: "Weekly completed care visits",
        newTenants: "Organizations onboarded this week",
        activeUsers: {
            label: "Platform WAU",
            hint: "Weekly Active Users (all roles combined)",
        },
    },
    monthly: {
        versus: "vs last month",
        visits: "Monthly completed care visits",
        newTenants: "Organizations onboarded this month",
        activeUsers: {
            label: "Platform MAU",
            hint: "Monthly Active Users (all roles combined)",
        },
    },
    custom: {
        versus: "vs prior period",
        visits: "Completed care visits",
        newTenants: "Organizations onboarded in this period",
        activeUsers: {
            label: "Platform active users",
            hint: "Active users in this period (all roles combined)",
        },
    },
};
