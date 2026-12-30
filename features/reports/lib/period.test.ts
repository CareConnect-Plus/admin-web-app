import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { customWindow } from "./period";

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
