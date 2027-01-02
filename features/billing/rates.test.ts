import { describe, expect, it } from "vitest";

import type { PlanRate, RateDetail } from "@/features/billing/types";
import { PLANS_STUB } from "@/features/plans/stubs/plans";
import { seedBillingRates } from "@/mocks/fixtures/billingRates";

import {
    alreadySaved,
    hasStarted,
    newestFirst,
    onePerPlan,
    overTwelveMonths,
    priceLines,
    samePrices,
} from "./rates";

// covers: spec 0025 AC-2, AC-5, AC-10, AC-11 and AC-13 to AC-15 (the rules on
// their own)

const RATE = seedBillingRates()[0];
const INPUT = {
    monthlyFee: 450000,
    annualFee: 4860000,
    overagePerPatient: 400,
    overagePerCarer: 600,
    effectiveDate: "2027-01-02",
};

describe("rates", () => {
    it("compares prices without the date, and never reads empty as ₦0", () => {
        expect(samePrices(RATE, INPUT)).toBe(true);
        expect(
            samePrices(
                { ...RATE, overagePerCarer: null },
                { ...INPUT, overagePerCarer: 0 },
            ),
        ).toBe(false);
    });

    it("says a price was not set before", () => {
        expect(priceLines({ ...RATE, overagePerCarer: null }, INPUT)).toEqual([
            "Overage per carer: from not set to ₦600",
        ]);
    });

    it("finds an annual fee above twelve months, in whole kobo", () => {
        // 12 * 1.1 is 13.200000000000001 as a plain number.
        expect(overTwelveMonths(1.1, 13.2)).toBeNull();
        expect(overTwelveMonths(0.07, 0.84)).toBeNull();
        expect(overTwelveMonths(1.1, 13.21)).toBe(13.2);
    });
});

const WAITING: PlanRate = {
    ...RATE,
    id: "waiting",
    monthlyFee: 500000,
    effectiveDate: "2027-02-01",
    status: "SCHEDULED",
};
const detail = (changes: Partial<RateDetail> = {}): RateDetail => ({
    plan: PLANS_STUB[0],
    current: RATE,
    scheduled: null,
    history: [RATE],
    ...changes,
});

describe("alreadySaved (AC-13, AC-14)", () => {
    const input = { ...INPUT, effectiveDate: RATE.effectiveDate! };

    it("needs the same prices and the same date", () => {
        expect(alreadySaved(detail(), input)).toBe(true);
        expect(alreadySaved(detail(), INPUT)).toBe(false);
        expect(alreadySaved(detail(), { ...input, monthlyFee: 1 })).toBe(false);
    });

    it("finds a change that waits, and nothing on a plan without rates", () => {
        const sent = {
            ...INPUT,
            monthlyFee: 500000,
            effectiveDate: "2027-02-01",
        };
        expect(alreadySaved(detail({ scheduled: WAITING }), sent)).toBe(true);
        expect(alreadySaved(detail({ current: null, history: [] }), sent)).toBe(
            false,
        );
    });
});

describe("hasStarted (AC-15)", () => {
    it("knows the rate by its id, or by its prices and date under a new id", () => {
        const started = { ...WAITING, status: "ACTIVE" as const };
        expect(hasStarted(detail({ current: started }), WAITING)).toBe(true);
        expect(
            hasStarted(detail({ current: { ...started, id: "new" } }), WAITING),
        ).toBe(true);
    });

    it("knows a rate that started and was replaced since", () => {
        const replaced = { ...WAITING, status: "SUPERSEDED" as const };
        expect(hasStarted(detail({ history: [RATE, replaced] }), WAITING)).toBe(
            true,
        );
    });

    it("is false while it waits, and once it is gone", () => {
        expect(
            hasStarted(
                detail({ scheduled: WAITING, history: [WAITING, RATE] }),
                WAITING,
            ),
        ).toBe(false);
        expect(hasStarted(detail(), WAITING)).toBe(false);
    });
});

describe("the rows (AC-2, AC-5)", () => {
    it("shows a waiting rate only for a plan with none in effect", () => {
        const first = { ...WAITING, id: "first", planId: "new-plan" };
        expect(
            onePerPlan({ active: [RATE], scheduled: [WAITING, first] }),
        ).toEqual([RATE, first]);
    });

    it("sorts versions newest first without changing the list it was given", () => {
        const given = [RATE, WAITING];
        expect(newestFirst(given)).toEqual([WAITING, RATE]);
        expect(given).toEqual([RATE, WAITING]);
    });
});
