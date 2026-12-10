import type { Domain, Input, Schema } from "@/lib/api/types";

/*
 * Tenant Management domain types, built from the wire schemas (spec 0005).
 * `subscriptionTier` stays a plain `string` on purpose: plans are configured
 * data (feature 16), not a fixed list.
 */

/** From the suspend and activate endpoints. */
export const TENANT_STATUSES = [
    "ACTIVE", // ASSUMED: tenant status value
    "SUSPENDED", // ASSUMED: tenant status value
] as const;

export type TenantStatus = (typeof TENANT_STATUSES)[number];

export type TenantSummary = Domain<
    Schema<"TenantSummary">,
    "payoutBankCode" | "payoutAccountMasked",
    // The wire now lists BASIC, STANDARD and PREMIUM; kept a string on purpose.
    { status: TenantStatus; subscriptionTier: string }
>;

export type ProvisionTenantInput = Input<
    Schema<"SystemTenantProvisioningRequest">
>;
