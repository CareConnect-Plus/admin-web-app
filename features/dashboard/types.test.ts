import { describe, expect, expectTypeOf, it } from "vitest";

import type { Page, Schema } from "@/lib/api/types";

import type {
    ActiveVisitRow,
    CarersOnShift,
    DashboardOverview,
    PlatformDashboard,
    PlatformTenant,
    TenantCounts,
    TenantOverviewRow,
    VisitCapUsage,
    VisitCarer,
} from "./types";

// covers: spec 0005 AC-6 (wire keys) for the tenant dashboard

describe("dashboard domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof DashboardOverview>().toEqualTypeOf<
            keyof Schema<"Dashboard">
        >();
        expectTypeOf<keyof VisitCapUsage>().toEqualTypeOf<
            keyof Schema<"VisitCapUsage">
        >();
        expectTypeOf<keyof CarersOnShift>().toEqualTypeOf<
            keyof Schema<"CarersOnShift">
        >();
        expectTypeOf<keyof ActiveVisitRow>().toEqualTypeOf<
            keyof Schema<"VisitRow">
        >();
        expectTypeOf<keyof VisitCarer>().toEqualTypeOf<
            keyof Schema<"TenantOperationsPerson">
        >();
        expectTypeOf<keyof Page<ActiveVisitRow>>().toEqualTypeOf<
            keyof Schema<"PageVisitRow">
        >();
        expect(true).toBe(true);
    });

    it("keep every wire key of the platform dashboard", () => {
        expectTypeOf<keyof PlatformDashboard>().toEqualTypeOf<
            keyof Schema<"PlatformDashboard">
        >();
        expectTypeOf<keyof TenantCounts>().toEqualTypeOf<
            keyof Schema<"TenantCards">
        >();
        expectTypeOf<keyof PlatformTenant>().toEqualTypeOf<
            keyof Schema<"TenantRow">
        >();
        expectTypeOf<keyof TenantOverviewRow>().toEqualTypeOf<
            keyof Schema<"OverviewRow">
        >();
        expect(true).toBe(true);
    });
});
