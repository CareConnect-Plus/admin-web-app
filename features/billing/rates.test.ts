import { describe, expect, it } from "vitest";

import { seedBillingRates } from "@/mocks/fixtures/billingRates";

import { overTwelveMonths, priceLines, samePrices } from "./rates";

// covers: spec 0025 AC-10, AC-11 and AC-14 (comparing prices)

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
