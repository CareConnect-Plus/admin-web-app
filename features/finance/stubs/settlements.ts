/*
 * Placeholder earnings settlements: one per closed visit. No endpoint serves
 * these yet, so every value is a stub (spec 0010). Replace with typed calls in
 * `features/finance/api/` once the backend lands.
 */

import {
    applyDeductions,
    type AppliedDeduction,
    type DeductionRule,
} from "@/features/finance/stubs/deductions";
import {
    STAFF_PEOPLE,
    type StaffPerson,
} from "@/features/finance/stubs/people";

export type SettlementStatus = "SETTLED" | "PENDING" | "FAILED" | "DISPUTED";

export type Settlement = {
    visitRef: string;
    visitDate: string;
    carer: StaffPerson;
    actualMinutes: number;
    limitMinutes: number;
    /** min(actual, limit). */
    payableMinutes: number;
    /** NGN per hour; null when no pay band is assigned. */
    hourlyRate: number | null;
    payBand: string | null;
    /** null until calculated. */
    gross: number | null;
    deductions: AppliedDeduction[] | null;
    net: number | null;
    status: SettlementStatus;
    visitClosedAt: string;
    patientPinCaptured: boolean;
    settledAt: string | null;
    walletBefore: number;
    walletAfter: number | null;
    walletTxn: string | null;
    /** Why calculation failed, for FAILED only. */
    failure: { title: string; body: string } | null;
    calculatedAt: string;
    /** The rules this settlement used (a snapshot of the staff type's set). */
    rules: DeductionRule[];
};

const RULES: DeductionRule[] = [
    { name: "Platform fee", percent: 5 }, // STUB:
    { name: "Admin levy", percent: 2 }, // STUB:
];

type Seed = {
    ref: string;
    date: string;
    carer: number;
    actual: number;
    limit: number;
    rate: number | null;
    band: string | null;
    status: SettlementStatus;
    calculated: boolean;
    rules?: DeductionRule[];
};

const SEEDS: Seed[] = [
    {
        ref: "VIS-00146",
        date: "2026-12-08",
        carer: 2,
        actual: 140,
        limit: 120,
        rate: 2400,
        band: "Band A",
        status: "SETTLED",
        calculated: true,
    }, // STUB:
    {
        ref: "VIS-00145",
        date: "2026-11-27",
        carer: 0,
        actual: 140,
        limit: 120,
        rate: 2400,
        band: "Band A",
        status: "SETTLED",
        calculated: true,
    }, // STUB:
    {
        ref: "VIS-00144",
        date: "2026-11-25",
        carer: 1,
        actual: 90,
        limit: 120,
        rate: null,
        band: null,
        status: "PENDING",
        calculated: false,
    }, // STUB:
    {
        ref: "VIS-00143",
        date: "2026-11-11",
        carer: 2,
        actual: 90,
        limit: 120,
        rate: 3000,
        band: "Band C",
        status: "SETTLED",
        calculated: true,
        rules: [RULES[0]],
    }, // STUB:
    {
        ref: "VIS-00142",
        date: "2026-10-28",
        carer: 3,
        actual: 120,
        limit: 120,
        rate: 1800,
        band: "Band D",
        status: "DISPUTED",
        calculated: true,
    }, // STUB:
    {
        ref: "VIS-00141",
        date: "2026-10-26",
        carer: 4,
        actual: 105,
        limit: 120,
        rate: null,
        band: null,
        status: "FAILED",
        calculated: true,
    }, // STUB:
    {
        ref: "VIS-00140",
        date: "2026-10-22",
        carer: 5,
        actual: 120,
        limit: 120,
        rate: 2400,
        band: "Band A",
        status: "PENDING",
        calculated: true,
    }, // STUB:
];

export const SETTLEMENTS_STUB: Settlement[] = SEEDS.map(seed => {
    const payable = Math.min(seed.actual, seed.limit);
    const rules = seed.rules ?? RULES;
    // A failed settlement still shows the gross from the last known rate.
    const rate = seed.rate ?? (seed.status === "FAILED" ? 2400 : null);
    const gross =
        seed.calculated && rate !== null ? (rate * payable) / 60 : null;
    const result = gross === null ? null : applyDeductions(gross, rules);
    const settled = seed.status === "SETTLED";
    const walletBefore = 18250; // STUB:

    return {
        visitRef: seed.ref,
        visitDate: `${seed.date}T09:00:00+01:00`,
        carer: STAFF_PEOPLE[seed.carer],
        actualMinutes: seed.actual,
        limitMinutes: seed.limit,
        payableMinutes: payable,
        hourlyRate: rate,
        payBand: seed.band,
        gross,
        deductions: result?.applied ?? null,
        net: result?.net ?? null,
        status: seed.status,
        visitClosedAt: `${seed.date}T10:42:00+01:00`,
        patientPinCaptured: true, // STUB:
        settledAt: settled ? `${seed.date}T10:42:08+01:00` : null,
        walletBefore,
        walletAfter: settled && result ? walletBefore + result.net : null,
        walletTxn: settled ? seed.ref.replace("VIS", "WLT") : null,
        failure:
            seed.status === "FAILED"
                ? {
                      title: "Pay band assignment missing", // STUB:
                      body: "The visit closed successfully, but earnings could not be calculated. No funds were credited to the carer’s wallet.", // STUB:
                  }
                : null,
        calculatedAt: `${seed.date}T08:43:00+01:00`,
        rules,
    };
});

export function findSettlement(visitRef: string) {
    return SETTLEMENTS_STUB.find(s => s.visitRef === visitRef) ?? null;
}
