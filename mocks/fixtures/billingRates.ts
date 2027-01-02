import type { PlanRate } from "@/features/billing/types";

/*
 * STUB: the rates the mock `billingRates` group starts with (spec 0025).
 * Figures follow the Figma (nodes 4604:120257 and 4604:120549).
 */

type Version = readonly [
    status: PlanRate["status"],
    monthly: number,
    annual: number,
    patient: number,
    carer: number,
    effectiveDate: string,
    updatedAt: string,
];

// prettier-ignore
const VERSIONS: Record<string, Version[]> = { // STUB:
    "stub-plan-enterprise": [
        ["ACTIVE", 450000, 4860000, 400, 600, "2026-01-04", "2025-12-21T21:24:00Z"],
        ["SUPERSEDED", 430000, 4644000, 400, 600, "2025-10-01", "2025-09-18T21:24:00Z"],
        ["SUPERSEDED", 430000, 4644000, 350, 550, "2025-07-16", "2025-07-05T21:24:00Z"],
        ["SUPERSEDED", 400000, 4320000, 350, 550, "2025-04-20", "2025-04-16T21:24:00Z"],
    ],
    "stub-plan-professional": [
        ["SCHEDULED", 190000, 2280000, 600, 800, "2027-01-27", "2026-12-21T21:24:00Z"],
        ["ACTIVE", 185000, 1998000, 500, 750, "2026-12-18", "2026-12-18T21:24:00Z"],
        ["SUPERSEDED", 180000, 1860000, 450, 650, "2026-11-18", "2026-11-05T21:24:00Z"],
        ["SUPERSEDED", 180000, 1860000, 400, 650, "2026-09-16", "2026-09-05T21:24:00Z"],
        ["SUPERSEDED", 180000, 1860000, 400, 600, "2026-04-20", "2026-04-16T21:24:00Z"],
    ],
    "stub-plan-starter": [
        ["ACTIVE", 75000, 810000, 650, 900, "2026-11-16", "2026-11-05T21:24:00Z"],
        ["SUPERSEDED", 70000, 756000, 600, 850, "2026-04-20", "2026-04-16T21:24:00Z"],
    ],
    "stub-plan-legacy": [
        ["ACTIVE", 95000, 1026000, 700, 950, "2026-04-20", "2026-04-16T21:24:00Z"],
    ],
};

export const seedBillingRates = (): PlanRate[] =>
    Object.entries(VERSIONS).flatMap(([planId, versions]) =>
        versions.map(
            ([
                status,
                monthlyFee,
                annualFee,
                overagePerPatient,
                overagePerCarer,
                effectiveDate,
                updatedAt,
            ]) => ({
                id: `stub-rate-${planId}-${effectiveDate}`,
                planId,
                planName: null, // The handler sends the plan's name as it is now.
                monthlyFee,
                annualFee,
                overagePerPatient,
                overagePerCarer,
                effectiveDate,
                status,
                updatedByName: "John Akinola",
                updatedAt,
            }),
        ),
    );
