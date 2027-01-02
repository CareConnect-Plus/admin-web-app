import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type { PlanRate, RateCounts, RateDetail, RateInput } from "./types";

// covers: spec 0005 AC-6 (wire keys) for billing rates

describe("billing rate domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof PlanRate>().toEqualTypeOf<
            keyof Schema<"PlanRate">
        >();
        expectTypeOf<keyof RateCounts>().toEqualTypeOf<
            keyof Schema<"RateCards">
        >();
        expectTypeOf<keyof RateDetail>().toEqualTypeOf<
            keyof Schema<"RateDetail">
        >();
        expectTypeOf<keyof RateInput>().toEqualTypeOf<
            keyof Schema<"RateInput">
        >();
        expect(true).toBe(true);
    });
});
