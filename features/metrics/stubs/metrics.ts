import type { MetricsRange } from "@/features/metrics/lib/range";
import type {
    Metric,
    OperationalMetrics,
    PlanAdoption,
    TenantMix,
    VisitTrendPoint,
} from "@/features/metrics/types";
import {
    daysIn,
    lengthOf,
    type DateWindow,
} from "@/features/reports/lib/period";

/*
 * STUB: this whole file stands in for `GET /admin/sys/metrics`. The Monthly
 * figures are the Figma's (node 4604:119344); the other ranges scale them.
 * Delete it when the endpoint is wired.
 */

/** STUB: the visits in the Figma's four bars. */
const WEEK_VISITS = [1235, 1393, 897, 1319]; // STUB:

const MIX: TenantMix = {
    active: 96,
    newlyAdded: 9,
    suspended: 2,
    deactivated: 2,
}; // STUB:

/** STUB: counts that give the Figma's percentages. */
const ADOPTION: PlanAdoption[] = [
    { planCode: "STARTER", tenants: 33, emar: 14, iot: 5, lms: 18 }, // STUB:
    { planCode: "PROFESSIONAL", tenants: 23, emar: 18, iot: 11, lms: 17 }, // STUB:
    { planCode: "ENTERPRISE", tenants: 49, emar: 47, iot: 42, lms: 45 }, // STUB:
];

/** STUB: a figure with the change that leads to it. */
function metric(value: number, changePercent: number): Metric {
    const previous = Math.round(value / (1 + changePercent / 100)); // STUB:
    return { value, previous, changePercent }; // STUB:
}

const weekOf = (day: string) =>
    Math.min(3, Math.ceil(Number(day.slice(8)) / 7) - 1); // STUB:

/** STUB: each week's visits spread over the days of it so far. */
function monthTrend(window: DateWindow): VisitTrendPoint[] {
    const days = daysIn(window); // STUB:
    return days.map((date, index) => {
        const week = days.filter(day => weekOf(day) === weekOf(date)); // STUB:
        const total = WEEK_VISITS[weekOf(date)]; // STUB:
        const even = Math.floor(total / week.length); // STUB:
        const isLast = weekOf(days[index + 1] ?? "") !== weekOf(date); // STUB:
        const visits = isLast ? total - even * (week.length - 1) : even; // STUB:
        return { date, visits }; // STUB:
    });
}

/** STUB: about 1,420 visits a day, the Figma's month over 30 days. */
const dayTrend = (window: DateWindow): VisitTrendPoint[] =>
    daysIn(window).map(date => ({
        date,
        visits: 1180 + ((Number(date.slice(8)) * 137) % 480), // STUB:
    }));

/** STUB: the metrics for `window`. */
export function operationalMetricsStub(
    range: MetricsRange,
    window: DateWindow,
): OperationalMetrics {
    const isMonth = range === "monthly"; // STUB:
    const trend = isMonth ? monthTrend(window) : dayTrend(window); // STUB:
    const months = isMonth ? 1 : lengthOf(window) / 30; // STUB:
    // STUB: people overlap from day to day, so their counts grow slowly.
    const reach = Math.min(1, 0.6 + 0.4 * months); // STUB:
    const visits = isMonth ? 42650 : trend.reduce((n, p) => n + p.visits, 0); // STUB:
    const added = Math.round(9 * months); // STUB:
    const addedBefore = Math.round(7 * months); // STUB:

    return {
        ...window, // STUB:
        activePatients: metric(Math.round(14820 * reach), 6.4), // STUB:
        activeCarers: metric(Math.round(3412 * reach), 4.1), // STUB:
        visitsCompleted: metric(visits, 9.2), // STUB:
        newTenants: {
            value: added, // STUB:
            previous: addedBefore, // STUB:
            changePercent: addedBefore
                ? ((added - addedBefore) / addedBefore) * 100
                : null, // STUB:
        },
        averageVisitsPerTenant: metric(Math.round(visits / MIX.active), 3.8), // STUB:
        activeUsers: metric(Math.round(4185 * reach), 8.2), // STUB:
        trend, // STUB:
        tenantMix: { ...MIX, newlyAdded: Math.min(MIX.active, added) }, // STUB:
        adoption: ADOPTION, // STUB:
    };
}

const ZERO: Metric = { value: 0, previous: 0, changePercent: 0 }; // STUB:

/** STUB: a platform with no activity yet (Figma node 4604:119222). */
export const EMPTY_METRICS_STUB: OperationalMetrics = {
    from: "2026-12-01", // STUB:
    to: "2026-12-31", // STUB:
    activePatients: ZERO, // STUB:
    activeCarers: ZERO, // STUB:
    visitsCompleted: ZERO, // STUB:
    newTenants: ZERO, // STUB:
    averageVisitsPerTenant: ZERO, // STUB:
    activeUsers: ZERO, // STUB:
    trend: [], // STUB:
    tenantMix: { active: 0, newlyAdded: 0, suspended: 0, deactivated: 0 }, // STUB:
    adoption: [], // STUB:
};
