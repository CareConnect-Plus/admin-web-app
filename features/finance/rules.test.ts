import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { formatDeduction } from "./components/FinanceBits";
import { dayFromToday, periodSoFar, todayInLagos } from "./lib/days";
import { memberOf, registeredOf } from "./lib/invoices";
import { lineAmount, parseAmount, sumAmounts } from "./rules";

// covers: spec 0010 AC-14, AC-22, AC-27

describe("amounts", () => {
    it("reads typed amounts, and nothing that is not one", () => {
        expect(parseAmount(" 2,500.50 ")).toBe(2500.5);
        for (const text of ["", "0", "-5", "2,50", "1.005", "₦20", "abc"])
            expect(parseAmount(text)).toBeNull();
    });

    it("puts a minus before an amount taken off, but never before zero", () => {
        expect(formatDeduction(240)).toBe("−₦240.00");
        expect(formatDeduction(0)).toBe("₦0.00");
    });

    it("never loses a kobo to floating point", () => {
        expect(sumAmounts([0.1, 0.2])).toBe(0.3);
        expect(lineAmount(1.5, 0.67)).toBe(1.01);
        expect(lineAmount(3, 19.99)).toBe(59.97);
    });
});

describe("days in Lagos", () => {
    beforeEach(() => vi.useFakeTimers({ toFake: ["Date"] }));
    afterEach(() => vi.useRealTimers());

    it("is already tomorrow in Lagos late in the UTC evening", () => {
        // 00:30 on Monday 1 March in Lagos, still 28 February in UTC.
        vi.setSystemTime(new Date("2027-02-28T23:30:00Z"));
        expect(todayInLagos()).toBe("2027-03-01");
        expect(dayFromToday(-1)).toBe("2027-02-28");
        expect(periodSoFar("weekly")).toEqual({
            from: "2027-03-01",
            to: "2027-03-01",
        });
        expect(periodSoFar("monthly").from).toBe("2027-03-01");
        expect(periodSoFar("quarterly").from).toBe("2027-01-01");
    });

    it("starts the week on Monday, also on a Sunday", () => {
        vi.setSystemTime(new Date("2027-01-03T12:00:00Z"));
        expect(periodSoFar("weekly")).toEqual({
            from: "2026-12-28",
            to: "2027-01-03",
        });
    });
});

describe("the family member of an invoice", () => {
    const person = (id: string, fullName: string, status = "REGISTERED") =>
        ({ id, fullName, status }) as Parameters<typeof memberOf>[0][number];
    const ada = person("a", "Ada");
    const ben = person("b", "Ben");

    it("counts only the registered ones", () => {
        expect(registeredOf([ada, person("c", "Cy", "INVITED")])).toEqual([
            ada,
        ]);
    });

    it("is the picked one, the only one, or the one with the saved name", () => {
        expect(memberOf([], null)).toBeNull();
        expect(memberOf([ada], null)).toBe(ada);
        expect(memberOf([ada, ben], null)).toBeNull();
        expect(memberOf([ada, ben], "b")).toBe(ben);
        expect(memberOf([ada, ben], null, "Ben")).toBe(ben);
        expect(memberOf([ada, person("d", "Ada")], null, "Ada")).toBeNull();
    });

    it("is never someone with another name than the saved one, unless picked", () => {
        expect(memberOf([ben], null, "Ada")).toBeNull();
        expect(memberOf([ben], null, "")).toBeNull();
        expect(memberOf([ben], "b", "Ada")).toBe(ben);
        expect(memberOf([ada], null, "Ada")).toBe(ada);
    });
});
