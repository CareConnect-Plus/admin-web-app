import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type {
    Metric,
    OperationalMetrics,
    PlanAdoption,
    TenantMix,
    VisitTrendPoint,
} from "./types";

// covers: spec 0005 AC-6 (wire keys) for operational metrics

describe("operational metrics domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof Metric>().toEqualTypeOf<keyof Schema<"Metric">>();
        expectTypeOf<keyof VisitTrendPoint>().toEqualTypeOf<
            keyof Schema<"PlatformTrendPoint">
        >();
        expectTypeOf<keyof TenantMix>().toEqualTypeOf<keyof Schema<"Mix">>();
        expectTypeOf<keyof PlanAdoption>().toEqualTypeOf<
            keyof Schema<"Adoption">
        >();
        expectTypeOf<keyof OperationalMetrics>().toEqualTypeOf<
            keyof Schema<"Metrics">
        >();
        expect(true).toBe(true);
    });
});
