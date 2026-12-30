import * as React from "react";

import type { PlanRate, RateDetail, RateInput } from "@/features/billing/types";
import { PLANS_STUB } from "@/features/plans/stubs/plans";
import type { Plan } from "@/features/plans/types";
import { toIsoDate } from "@/lib/format";

/*
 * STUB: billing rates until the `/sys/billing-rates` endpoints can be used.
 * Shapes follow the wire schemas and figures follow the Figma (nodes
 * 4604:120257 and 4604:120549). Replace this module with the queries and
 * mutations. The list and the detail page share one store, so a change on one
 * shows on the other until the page reloads.
 *
 * To see the empty screen (node 4604:120357), start the store with
 * EMPTY_RATES_STUB at the bottom.
 */

type Figures = readonly [
    monthly: number,
    annual: number,
    patient: number,
    carer: number,
    effectiveDate: string,
    updatedAt: string,
];

const [ENTERPRISE, PROFESSIONAL, STARTER, LEGACY] = PLANS_STUB; // STUB:

function rate(
    plan: Plan,
    status: PlanRate["status"],
    [monthly, annual, patient, carer, effectiveDate, updatedAt]: Figures,
): PlanRate {
    return {
        id: `stub-rate-${plan.id}-${effectiveDate}`, // STUB:
        planId: plan.id,
        planName: plan.name,
        monthlyFee: monthly,
        annualFee: annual,
        overagePerPatient: patient,
        overagePerCarer: carer,
        effectiveDate,
        status,
        updatedByName: "John Akinola", // STUB:
        updatedAt,
    };
}

function detail(
    plan: Plan,
    figures: { scheduled?: Figures; active: Figures; past: Figures[] },
): RateDetail {
    const current = rate(plan, "ACTIVE", figures.active);
    const scheduled = figures.scheduled
        ? rate(plan, "SCHEDULED", figures.scheduled)
        : null;
    return {
        plan,
        current,
        scheduled,
        history: [
            ...(scheduled ? [scheduled] : []),
            current,
            ...figures.past.map(past => rate(plan, "SUPERSEDED", past)),
        ],
    };
}

// prettier-ignore
export const RATES_STUB: readonly RateDetail[] = [ // STUB:
    detail(ENTERPRISE, {
        active: [450000, 4860000, 400, 600, "2026-01-04", "2025-12-21T21:24:00Z"],
        past: [
            [430000, 4644000, 400, 600, "2025-10-01", "2025-09-18T21:24:00Z"],
            [430000, 4644000, 350, 550, "2025-07-16", "2025-07-05T21:24:00Z"],
            [400000, 4320000, 350, 550, "2025-04-20", "2025-04-16T21:24:00Z"],
        ],
    }),
    detail(PROFESSIONAL, {
        scheduled: [190000, 2280000, 600, 800, "2027-01-27", "2026-12-21T21:24:00Z"],
        active: [185000, 1998000, 500, 750, "2026-12-18", "2026-12-18T21:24:00Z"],
        past: [
            [180000, 1860000, 450, 650, "2026-11-18", "2026-11-05T21:24:00Z"],
            [180000, 1860000, 400, 650, "2026-09-16", "2026-09-05T21:24:00Z"],
            [180000, 1860000, 400, 600, "2026-04-20", "2026-04-16T21:24:00Z"],
        ],
    }),
    detail(STARTER, {
        active: [75000, 810000, 650, 900, "2026-11-16", "2026-11-05T21:24:00Z"],
        past: [[70000, 756000, 600, 850, "2026-04-20", "2026-04-16T21:24:00Z"]],
    }),
    // The billing Figma calls this plan "Legacy".
    detail({ ...LEGACY, name: "Legacy" }, {
        active: [95000, 1026000, 700, 950, "2026-04-20", "2026-04-16T21:24:00Z"],
        past: [],
    }),
];

/** STUB: the same plans before any rate is configured. */
export const EMPTY_RATES_STUB: readonly RateDetail[] = RATES_STUB.map(
    ({ plan }) => ({ plan, current: null, scheduled: null, history: [] }),
);

let store: readonly RateDetail[] = RATES_STUB; // STUB: or EMPTY_RATES_STUB
const listeners = new Set<() => void>(); // STUB:

/** STUB: replaces every plan's rates. Tests use it to start clean. */
export function setRatesStub(next: readonly RateDetail[]) {
    store = next;
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};
const read = () => store;

/** STUB: becomes the billing rates query, and the rate detail query for one plan. */
export function useRatesStub() {
    return React.useSyncExternalStore(subscribe, read, read);
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const change = (planId: string, update: (d: RateDetail) => RateDetail) =>
    setRatesStub(store.map(d => (d.plan.id === planId ? update(d) : d)));

/**
 * STUB: becomes `POST /sys/billing-rates/{planId}`. A date after today waits
 * as a scheduled change; today replaces the current rate at once.
 */
export async function configureRateStub(
    planId: string,
    input: RateInput,
    updatedByName: string | null,
) {
    await wait(600);
    const now = new Date();
    const scheduled = input.effectiveDate > toIsoDate(now);
    change(planId, detail => {
        const next: PlanRate = {
            ...input,
            id: `stub-rate-${now.getTime()}`,
            planId,
            planName: detail.plan.name,
            status: scheduled ? "SCHEDULED" : "ACTIVE",
            updatedByName,
            updatedAt: now.toISOString(),
        };
        if (scheduled) {
            return {
                ...detail,
                scheduled: next,
                history: [next, ...detail.history],
            };
        }
        const past = detail.history.map(r =>
            r.status === "ACTIVE" ? { ...r, status: "SUPERSEDED" as const } : r,
        );
        return { ...detail, current: next, history: [next, ...past] };
    });
}

/** STUB: becomes `DELETE /sys/billing-rates/{planId}/scheduled`. */
export async function cancelScheduledRateStub(planId: string) {
    await wait(600);
    change(planId, detail => ({
        ...detail,
        scheduled: null,
        history: detail.history.filter(r => r.status !== "SCHEDULED"),
    }));
}
