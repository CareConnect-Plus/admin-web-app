import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import {
    TENANT_STATUSES,
    type Subscription,
    type SubscriptionEvent,
    type TenantDetail,
    type TenantProvisioned,
    type TenantSummary,
} from "./types";

// covers: spec 0005 AC-4 (status union), AC-6 (wire keys)

describe("tenants domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof TenantSummary>().toEqualTypeOf<
            keyof Schema<"TenantSummary">
        >();
        expectTypeOf<keyof TenantDetail>().toEqualTypeOf<
            keyof Schema<"TenantDetail">
        >();
        expectTypeOf<keyof Subscription>().toEqualTypeOf<
            keyof Schema<"Subscription">
        >();
        expectTypeOf<keyof SubscriptionEvent>().toEqualTypeOf<
            keyof Schema<"Event">
        >();
        expectTypeOf<keyof TenantProvisioned>().toEqualTypeOf<
            keyof Schema<"TenantProvisioned">
        >();
        expect(true).toBe(true);
    });

    it("keep subscriptionTier a plain string", () => {
        expectTypeOf<
            TenantSummary["subscriptionTier"]
        >().toEqualTypeOf<string>();
        expectTypeOf<TenantSummary["payoutBankCode"]>().toEqualTypeOf<
            string | null
        >();
        expect(TENANT_STATUSES).toEqual(["ACTIVE", "SUSPENDED"]);
    });
});
