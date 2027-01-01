import { describe, expect, expectTypeOf, it } from "vitest";

import type { Page, Schema } from "@/lib/api/types";

import type { RenewalCounts, RenewalRow } from "./types";

// covers: spec 0005 AC-6 (wire keys) for subscription renewals

describe("renewals domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof RenewalCounts>().toEqualTypeOf<
            keyof Schema<"RenewalCards">
        >();
        expectTypeOf<keyof RenewalRow>().toEqualTypeOf<
            keyof Schema<"TenantRow">
        >();
        expectTypeOf<keyof Page<RenewalRow>>().toEqualTypeOf<
            keyof Schema<"PageTenantRow">
        >();
        expect(true).toBe(true);
    });
});
