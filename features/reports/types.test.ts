import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type {
    CarerRating,
    RatedVisit,
    Satisfaction,
    SatisfactionSummary,
    TrendPoint,
} from "./types";

// covers: spec 0005 AC-6 (wire keys) for reports

describe("reports domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof Satisfaction>().toEqualTypeOf<
            keyof Schema<"Satisfaction">
        >();
        expectTypeOf<keyof SatisfactionSummary>().toEqualTypeOf<
            keyof Schema<"SatisfactionSummary">
        >();
        expectTypeOf<keyof TrendPoint>().toEqualTypeOf<
            keyof Schema<"ReportTrendPoint">
        >();
        expectTypeOf<keyof CarerRating>().toEqualTypeOf<
            keyof Schema<"CarerRating">
        >();
        expectTypeOf<keyof RatedVisit>().toEqualTypeOf<
            keyof Schema<"RatedVisit">
        >();
        expect(true).toBe(true);
    });
});
