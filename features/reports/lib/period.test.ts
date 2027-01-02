import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    customWindow,
    daysIn,
    priorWindow,
    windowForPeriod,
    windowForRange,
} from "./period";

// covers: the custom range the Satisfaction (spec 0014) and Operational
// Metrics (spec 0023) screens read from the URL

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-30T09:00Z") });
});

afterEach(() => {
    vi.useRealTimers();
});

describe("customWindow", () => {
    it.each([
        ["several days", "2026-12-01", "2026-12-10"],
        ["one day", "2026-12-10", "2026-12-10"],
        ["a range that ends today", "2026-12-01", "2026-12-30"],
        ["a leap day", "2024-02-29", "2024-03-01"],
    ])("accepts %s", (_, from, to) => {
        expect(customWindow(from, to)).toEqual({ from, to });
    });

    it.each([
        ["no start", null, "2026-12-10"],
        ["no end", "2026-12-01", null],
        ["an empty start", "", "2026-12-10"],
        ["a start after the end", "2026-12-11", "2026-12-10"],
        ["an end after today", "2026-12-01", "2026-12-31"],
        ["a month that does not exist", "2026-13-01", "2026-12-10"],
        ["a day that does not exist", "2026-02-30", "2026-12-10"],
        ["an end that does not exist", "2026-02-01", "2026-02-30"],
        ["another date format", "01/12/2026", "2026-12-10"],
    ])("refuses %s", (_, from, to) => {
        expect(customWindow(from, to)).toBeNull();
    });
});

// covers: spec 0014 AC-2, AC-3
describe("windowForRange", () => {
    const to = "2026-12-30";

    it.each([
        ["7d", "weekly", "2026-12-24"],
        ["30d", "monthly", "2026-12-01"],
        ["quarter", "quarterly", "2026-10-02"],
    ] as const)(
        "covers the same days for %s and %s, today included",
        (range, period, from) => {
            expect(windowForRange(range, null)).toEqual({ from, to });
            expect(windowForPeriod(period)).toEqual({ from, to });
        },
    );

    it("counts days back from today in Lagos, also late in the evening abroad", () => {
        vi.setSystemTime("2026-12-30T23:30Z");
        expect(windowForRange("quarter", null)).toEqual({
            from: "2026-10-03",
            to: "2026-12-31",
        });
    });

    it("takes a custom range of 365 days, and 14 days for a longer one", () => {
        const year = { from: "2025-12-31", to };
        expect(windowForRange("custom", year)).toEqual(year);
        expect(windowForRange("custom", { from: "2025-12-30", to })).toEqual({
            from: "2026-12-17",
            to,
        });
    });
});

describe("priorWindow", () => {
    it("is the same number of days, ending the day before", () => {
        expect(priorWindow({ from: "2024-03-01", to: "2024-03-07" })).toEqual({
            from: "2024-02-23",
            to: "2024-02-29",
        });
    });
});

describe("daysIn", () => {
    it("lists every day, a leap day included", () => {
        expect(daysIn({ from: "2024-02-28", to: "2024-03-01" })).toEqual([
            "2024-02-28",
            "2024-02-29",
            "2024-03-01",
        ]);
    });
});
