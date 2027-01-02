import { describe, expect, it } from "vitest";

import { totalPercent, validEntries } from "./useDeductionFormController";

// covers: spec 0010 AC-25

const entry = (percent: string, name = "Fee") => ({ name, percent });

describe("totalPercent", () => {
    it("adds percents with and without the sign, without rounding errors", () => {
        expect(totalPercent([entry("10%"), entry("5.5")])).toBe(15.5);
        expect(totalPercent([entry("0.1"), entry("0.2")])).toBe(0.3);
    });

    it("counts what is not a percent as nothing", () => {
        expect(totalPercent([entry(""), entry("abc"), entry("7")])).toBe(7);
        expect(totalPercent([])).toBe(0);
    });
});

describe("validEntries", () => {
    it("trims the names and reads the percents", () => {
        expect(validEntries([entry(" 12.5% ", " Union dues ")])).toEqual([
            { name: "Union dues", percent: 12.5 },
        ]);
    });

    it("allows exactly 100% in total, and nothing above it", () => {
        expect(validEntries([entry("60"), entry("40")])).toHaveLength(2);
        expect(validEntries([entry("60"), entry("40.01")])).toBeNull();
    });

    it.each([
        ["no entry", []],
        ["no name", [entry("5", " ")]],
        ["no percent", [entry("")]],
        ["zero", [entry("0")]],
        ["a negative one", [entry("-5")]],
        ["three decimals", [entry("5.125")]],
        ["words", [entry("five")]],
    ])("refuses %s", (_case, entries) => {
        expect(validEntries(entries)).toBeNull();
    });
});
