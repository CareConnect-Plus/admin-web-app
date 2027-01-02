import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type {
    Announcement,
    AnnouncementCounts,
    AnnouncementInput,
} from "./types";

// covers: spec 0005 AC-6 (wire keys) for spec 0026

describe("domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof Announcement>().toEqualTypeOf<
            keyof Schema<"Announcement">
        >();
        expectTypeOf<keyof AnnouncementCounts>().toEqualTypeOf<
            keyof Schema<"AnnouncementCards">
        >();
        expectTypeOf<keyof AnnouncementInput>().toEqualTypeOf<
            keyof Schema<"AnnouncementInput">
        >();
        expect(true).toBe(true);
    });
});
