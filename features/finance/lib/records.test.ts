import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { seedFinance } from "@/mocks/fixtures/finance";

import { newestCollections } from "./collections";
import { entriesText, sameDeduction } from "./deductions";
import { sameInvoice, viewOf } from "./invoices";
import { currentRate, newestRates, rateState, samePayBand } from "./payBands";

// covers: spec 0010 AC-18, AC-23, AC-24, AC-26

describe("newestCollections (AC-18)", () => {
    const [{ collections }] = seedFinance().mandates;
    const row = (
        id: string,
        periodStart: string | null,
        attemptedAt: string | null = null,
    ) => ({ ...collections[0], id, periodStart, attemptedAt });
    const ids = (rows: Parameters<typeof newestCollections>[0]) =>
        newestCollections(rows).map(({ id }) => id);

    it("puts the latest billing period first, and one with no dates last", () => {
        expect(
            ids([
                row("none", null),
                row("old", "2026-11-01"),
                row("new", "2026-12-01"),
            ]),
        ).toEqual(["new", "old", "none"]);
    });

    it("uses the last attempt within one period", () => {
        expect(
            ids([
                row("first", "2026-12-01", "2026-12-02T08:00:00Z"),
                row("second", "2026-12-01", "2026-12-05T08:00:00Z"),
            ]),
        ).toEqual(["second", "first"]);
    });

    it("leaves the given list alone", () => {
        const rows = [row("a", "2026-11-01"), row("b", "2026-12-01")];
        newestCollections(rows);
        expect(rows.map(({ id }) => id)).toEqual(["a", "b"]);
    });
});

describe("pay band rates (AC-24)", () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date("2027-01-15T12:00:00Z"));
    });
    afterEach(() => vi.useRealTimers());

    const rate = (effectiveDate: string | null, current = false) => ({
        ...seedFinance().payBands[0].rateHistory[0],
        effectiveDate,
        current,
    });

    it("names a rate current, scheduled or superseded", () => {
        expect(rateState(rate("2026-10-01", true))).toBe("CURRENT");
        expect(rateState(rate("2027-01-16"))).toBe("SCHEDULED");
        expect(rateState(rate("2026-10-01"))).toBe("SUPERSEDED");
        expect(rateState(rate(null))).toBe("SUPERSEDED");
    });

    it("lists the newest start day first", () => {
        const days = newestRates([
            rate("2026-10-01"),
            rate("2027-02-01"),
            rate(null),
        ]).map(({ effectiveDate }) => effectiveDate);
        expect(days).toEqual(["2027-02-01", "2026-10-01", null]);
    });

    it("takes the rate in force, not one that is still to start", () => {
        const [band] = seedFinance().payBands;
        band.rateHistory.unshift({ ...rate("2027-02-01"), hourlyRate: 9000 });
        expect(currentRate(band)).toBe(2500);
    });

    it("falls back to the band's own rate with no history", () => {
        const [band] = seedFinance().payBands;
        expect(currentRate({ ...band, rateHistory: [] })).toBe(2500);
    });
});

describe("whether someone changed a pay band (AC-26)", () => {
    it("ignores what the form cannot change, and the order of staff types", () => {
        const [a] = seedFinance().payBands;
        const [b] = seedFinance().payBands;
        b.payBand.staffAssigned += 1;
        b.payBand.staffTypes.reverse();
        expect(samePayBand(a, b)).toBe(true);
    });

    it("notices a name, a staff type and a scheduled rate", () => {
        const [a] = seedFinance().payBands;
        const renamed = structuredClone(a);
        renamed.payBand.name = "Other";
        const fewer = structuredClone(a);
        fewer.payBand.staffTypes = [];
        const scheduled = structuredClone(a);
        scheduled.rateHistory.push({
            ...a.rateHistory[0],
            effectiveDate: "2030-01-01",
            current: false,
        });
        for (const changed of [renamed, fewer, scheduled])
            expect(samePayBand(a, changed)).toBe(false);
    });
});

describe("whether someone changed a deduction set (AC-26)", () => {
    it("ignores who changed it last", () => {
        const [a] = seedFinance().deductions;
        const [b] = seedFinance().deductions;
        b.deduction.modifiedByName = "Someone else";
        expect(sameDeduction(a, b)).toBe(true);
    });

    it("notices a percent, and the order, which changes the sums", () => {
        const [a] = seedFinance().deductions;
        const percent = structuredClone(a);
        percent.deduction.entries[0].percent = 11;
        const order = structuredClone(a);
        order.deduction.entries.reverse();
        expect(sameDeduction(a, percent)).toBe(false);
        expect(sameDeduction(a, order)).toBe(false);
    });

    it("writes the entries on one line, also with missing parts", () => {
        expect(
            entriesText([
                { name: "Platform fee", percent: 10 },
                { name: null, percent: null },
            ]),
        ).toBe("Platform fee (10%) ·  (?%)");
        expect(entriesText([])).toBe("None");
    });
});

describe("whether someone changed an invoice (AC-23, AC-26)", () => {
    it("ignores the history and the status", () => {
        const [a] = seedFinance().invoices;
        const [b] = seedFinance().invoices;
        b.history = [];
        b.invoice.status = "SENT";
        expect(sameInvoice(a, b)).toBe(true);
    });

    it("notices a price, a due date and a recipient", () => {
        const [a] = seedFinance().invoices;
        const price = structuredClone(a);
        price.items[0].unitPrice = 1;
        const due = structuredClone(a);
        due.invoice.dueDate = "2030-01-01";
        const person = structuredClone(a);
        person.recipientName = "Ben Okonkwo";
        for (const changed of [price, due, person])
            expect(sameInvoice(a, changed)).toBe(false);
    });

    it("bills from whoever made it, else the admin who is looking", () => {
        const [saved] = seedFinance().invoices;
        expect(viewOf(saved, "Ada Admin").billedBy).toBe("Kemi Olusanya");
        expect(
            viewOf({ ...saved, createdByName: null }, "Ada Admin").billedBy,
        ).toBe("Ada Admin");
    });
});
