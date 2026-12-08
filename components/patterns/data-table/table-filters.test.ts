import { describe, expect, it } from "vitest";

import { tableFilter } from "./table-filters";

// covers: AC-14 (URL filters hold ids, enums and record dates only; invalid input falls back)

type Parser<T> = {
    parse: (q: string) => T | null;
    serialize: (v: T) => string;
};
const parserOf = <T>(filter: { parser: unknown }) => filter.parser as Parser<T>;

describe("tableFilter.oneOf", () => {
    const filter = tableFilter.oneOf(["admin", "viewer"]);
    const parser = parserOf<string>(filter);

    it("parses a listed value and rejects anything else", () => {
        expect(parser.parse("admin")).toBe("admin");
        expect(parser.parse("owner")).toBeNull();
    });

    it("is off by default and active once a value is set", () => {
        expect(filter.defaultValue).toBeNull();
        expect(filter.isActive(null)).toBe(false);
        expect(filter.isActive("admin")).toBe(true);
    });
});

describe("tableFilter.manyOf", () => {
    const filter = tableFilter.manyOf(["a", "b", "c"]);
    const parser = parserOf<string[]>(filter);

    it("parses a comma list, keeping only listed values", () => {
        expect(parser.parse("a,c")).toEqual(["a", "c"]);
        expect(parser.parse("a,zzz")).toEqual(["a"]);
    });

    it("counts as one active filter however many values are picked", () => {
        expect(filter.defaultValue).toEqual([]);
        expect(filter.isActive([])).toBe(false);
        expect(filter.isActive(["a", "b", "c"])).toBe(true);
    });
});

describe("tableFilter.id", () => {
    const parser = parserOf<string>(tableFilter.id());

    it("accepts letters, digits, dash and underscore", () => {
        expect(parser.parse("fac_01-AB")).toBe("fac_01-AB");
    });

    it("rejects personal looking or unsafe values", () => {
        expect(parser.parse("jane@example.com")).toBeNull();
        expect(parser.parse("Jane Doe")).toBeNull();
        expect(parser.parse("")).toBeNull();
    });

    it("rejects ids longer than 64 characters", () => {
        expect(parser.parse("a".repeat(64))).toBe("a".repeat(64));
        expect(parser.parse("a".repeat(65))).toBeNull();
    });
});

describe("tableFilter.isoDate", () => {
    const parser = parserOf<string>(tableFilter.isoDate());

    it("keeps a valid day as the same string, with no time zone shift", () => {
        expect(parser.parse("2026-11-30")).toBe("2026-11-30");
    });

    it("rejects malformed days", () => {
        expect(parser.parse("30-11-2026")).toBeNull();
        expect(parser.parse("not-a-date")).toBeNull();
    });
});

describe("tableFilter.isoDateRange", () => {
    const filter = tableFilter.isoDateRange();
    const parser = parserOf<{ from: string; to: string }>(filter);

    it("parses from_to into one range value", () => {
        expect(parser.parse("2026-11-01_2026-11-30")).toEqual({
            from: "2026-11-01",
            to: "2026-11-30",
        });
    });

    it("serializes back to one param with the earlier date first", () => {
        expect(parser.serialize({ from: "2026-11-01", to: "2026-11-30" })).toBe(
            "2026-11-01_2026-11-30",
        );
    });

    it("accepts a single day range", () => {
        expect(parser.parse("2026-11-30_2026-11-30")).toEqual({
            from: "2026-11-30",
            to: "2026-11-30",
        });
    });

    it("rejects a range whose start is after its end", () => {
        expect(parser.parse("2026-11-30_2026-11-01")).toBeNull();
    });

    it("rejects missing halves and extra parts", () => {
        expect(parser.parse("2026-11-01")).toBeNull();
        expect(parser.parse("2026-11-01_")).toBeNull();
        expect(parser.parse("2026-11-01_2026-11-02_2026-11-03")).toBeNull();
    });

    it("counts once when set", () => {
        expect(filter.isActive(null)).toBe(false);
        expect(filter.isActive({ from: "2026-11-01", to: "2026-11-30" })).toBe(
            true,
        );
    });
});

// covers: spec 0007 AC-2 (role search in the URL)
describe("tableFilter.text", () => {
    const filter = tableFilter.text();
    const parser = parserOf<string>(filter);

    it("trims, caps at 100 characters and reads blank as off", () => {
        expect(parser.parse("  care  ")).toBe("care");
        expect(parser.parse("   ")).toBeNull();
        expect(parser.parse("x".repeat(120))).toHaveLength(100);
    });

    it("is off by default and active once text is set", () => {
        expect(filter.defaultValue).toBe("");
        expect(filter.isActive("")).toBe(false);
        expect(filter.isActive("   ")).toBe(false);
        expect(filter.isActive("care")).toBe(true);
    });
});
