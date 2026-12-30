import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type {
    BleSync,
    DatabasePool,
    HealthBreach,
    HealthPoint,
    HealthReport,
    MonitoringThresholds,
} from "./types";

// covers: spec 0005 AC-6 (wire keys) for platform monitoring

describe("platform monitoring domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof MonitoringThresholds>().toEqualTypeOf<
            keyof Schema<"MonitoringThresholds">
        >();
        expectTypeOf<keyof BleSync>().toEqualTypeOf<keyof Schema<"Ble">>();
        expectTypeOf<keyof DatabasePool>().toEqualTypeOf<
            keyof Schema<"Pool">
        >();
        expectTypeOf<keyof HealthPoint>().toEqualTypeOf<
            keyof Schema<"MonitoringPoint">
        >();
        expectTypeOf<keyof HealthBreach>().toEqualTypeOf<
            keyof Schema<"Breach">
        >();
        expectTypeOf<keyof HealthReport>().toEqualTypeOf<
            keyof Schema<"Health">
        >();
        expect(true).toBe(true);
    });
});
