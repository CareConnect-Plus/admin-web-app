import { describe, expect, it } from "vitest";

import { initialsOf } from "./initials";

// covers: spec 0004 value sourcing (avatar initials)

describe("initialsOf", () => {
    it("uses the first letters of the first and last words", () => {
        expect(initialsOf("Adekola Adesanya")).toBe("AA");
        expect(initialsOf("Stub Platform Super Admin")).toBe("SA");
    });

    it("uses one letter for one word, upper case", () => {
        expect(initialsOf("ada")).toBe("A");
    });

    it("ignores extra spaces and falls back to ? for a blank name", () => {
        expect(initialsOf("  Ada   Obi  ")).toBe("AO");
        expect(initialsOf("   ")).toBe("?");
        expect(initialsOf("")).toBe("?");
    });
});
