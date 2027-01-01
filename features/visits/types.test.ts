import { describe, expect, expectTypeOf, it } from "vitest";

import type {
    GpsPoint,
    LiveMap,
    MapPin,
    MapSummary,
    VisitCarer,
    VisitDetail,
    VisitRating,
    VisitRow,
    VisitSummary,
} from "@/features/visits/types";
import type { Schema } from "@/lib/api/types";

// covers: spec 0005 AC-6 (wire keys) for Visits & Operations

describe("visit domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof VisitRow>().toEqualTypeOf<
            keyof Schema<"VisitRow">
        >();
        expectTypeOf<keyof VisitSummary>().toEqualTypeOf<
            keyof Schema<"VisitSummary">
        >();
        expectTypeOf<keyof VisitDetail>().toEqualTypeOf<
            keyof Schema<"VisitDetail">
        >();
        expectTypeOf<keyof GpsPoint>().toEqualTypeOf<
            keyof Schema<"GpsPoint">
        >();
        expectTypeOf<keyof VisitRating>().toEqualTypeOf<
            keyof Schema<"Rating">
        >();
        expectTypeOf<keyof VisitCarer>().toEqualTypeOf<
            keyof Schema<"TenantOperationsPerson">
        >();
        expectTypeOf<keyof LiveMap>().toEqualTypeOf<keyof Schema<"LiveMap">>();
        expectTypeOf<keyof MapPin>().toEqualTypeOf<keyof Schema<"MapPin">>();
        expectTypeOf<keyof MapSummary>().toEqualTypeOf<
            keyof Schema<"MapSummary">
        >();
        expect(true).toBe(true);
    });
});
