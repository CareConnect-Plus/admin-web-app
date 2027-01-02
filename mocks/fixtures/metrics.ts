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
 * STUB: what the mocked Operational Metrics report (spec 0023). A range that
 * starts on the 1st and stays in that month has the Figma's figures (node
 * 4604:119344); any other range scales them.
 */

/** The visits in the Figma's four bars. */
const WEEK_VISITS = [1235, 1393, 897, 1319];

const MIX: TenantMix = {
    active: 96,
    newlyAdded: 9,
    suspended: 2,
    deactivated: 2,
};

/** Counts that give the Figma's percentages. */
const ADOPTION: PlanAdoption[] = [
    { planCode: "STARTER", tenants: 33, emar: 14, iot: 5, lms: 18 },
    { planCode: "PROFESSIONAL", tenants: 23, emar: 18, iot: 11, lms: 17 },
    { planCode: "ENTERPRISE", tenants: 49, emar: 47, iot: 42, lms: 45 },
];

/** A figure with the change that leads to it. */
function metric(value: number, changePercent: number): Metric {
    const previous = Math.round(value / (1 + changePercent / 100));
    return { value, previous, changePercent };
}

const weekOf = (day: string) =>
    Math.min(3, Math.ceil(Number(day.slice(8)) / 7) - 1);

/** Each week's visits spread over the days of it so far. */
function monthTrend(window: DateWindow): VisitTrendPoint[] {
    const days = daysIn(window);
    return days.map((date, index) => {
        const week = days.filter(day => weekOf(day) === weekOf(date));
        const total = WEEK_VISITS[weekOf(date)];
        const even = Math.floor(total / week.length);
        const isLast = weekOf(days[index + 1] ?? "") !== weekOf(date);
        const visits = isLast ? total - even * (week.length - 1) : even;
        return { date, visits };
    });
}

/** About 1,420 visits a day, the Figma's month over 30 days. */
const dayTrend = (window: DateWindow): VisitTrendPoint[] =>
    daysIn(window).map(date => ({
        date,
        visits: 1180 + ((Number(date.slice(8)) * 137) % 480),
    }));

/** The report for `window`. */
export function mockMetrics(window: DateWindow): OperationalMetrics {
    const isMonth = window.from === `${window.to.slice(0, 7)}-01`;
    const trend = isMonth ? monthTrend(window) : dayTrend(window);
    const months = isMonth ? 1 : lengthOf(window) / 30;
    // People overlap from day to day, so their counts grow slowly.
    const reach = Math.min(1, 0.6 + 0.4 * months);
    const visits = isMonth ? 42650 : trend.reduce((n, p) => n + p.visits, 0);
    const added = Math.round(9 * months);
    const addedBefore = Math.round(7 * months);

    return {
        ...window,
        activePatients: metric(Math.round(14820 * reach), 6.4),
        activeCarers: metric(Math.round(3412 * reach), 4.1),
        visitsCompleted: metric(visits, 9.2),
        newTenants: {
            value: added,
            previous: addedBefore,
            changePercent: addedBefore
                ? ((added - addedBefore) / addedBefore) * 100
                : null,
        },
        averageVisitsPerTenant: metric(Math.round(visits / MIX.active), 3.8),
        // The contract: only the latest sign in is stored, so nothing earlier.
        activeUsers: {
            value: Math.round(4185 * reach),
            previous: null,
            changePercent: null,
        },
        trend,
        tenantMix: { ...MIX, newlyAdded: Math.min(MIX.active, added) },
        adoption: ADOPTION,
    };
}

/** A platform with no activity yet (Figma node 4604:119222). */
export function mockEmptyMetrics(window: DateWindow): OperationalMetrics {
    const zero: Metric = { value: 0, previous: 0, changePercent: null };
    return {
        ...window,
        activePatients: zero,
        activeCarers: zero,
        visitsCompleted: zero,
        newTenants: zero,
        averageVisitsPerTenant: zero,
        activeUsers: { value: 0, previous: null, changePercent: null },
        trend: [],
        tenantMix: { active: 0, newlyAdded: 0, suspended: 0, deactivated: 0 },
        adoption: [],
    };
}
