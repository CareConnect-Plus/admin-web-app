import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type { Plan, PlanCounts, PlanInput } from "./types";

// covers: spec 0005 AC-6 (wire keys) for subscription plans

describe("plans domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof Plan>().toEqualTypeOf<keyof Schema<"Plan">>();
        expectTypeOf<keyof PlanCounts>().toEqualTypeOf<
            keyof Schema<"PlanCards">
        >();
        expectTypeOf<keyof PlanInput>().toEqualTypeOf<
            keyof Schema<"PlanInput">
        >();
        expect(true).toBe(true);
    });
});
