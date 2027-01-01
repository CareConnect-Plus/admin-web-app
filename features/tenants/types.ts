import type { PlatformTenant } from "@/features/dashboard/types";
import type { Domain, Input, Schema } from "@/lib/api/types";

/*
 * Tenant Management domain types, built from the wire schemas (spec 0005).
 * `subscriptionTier` stays a plain `string` on purpose: plans are configured
 * data (feature 16), not a fixed list.
 */

/** From the suspend and activate endpoints. */
export const TENANT_STATUSES = [
    "ACTIVE",
    "SUSPENDED",
] as const satisfies readonly Schema<"TenantSummary">["status"][];

export type TenantStatus = (typeof TENANT_STATUSES)[number];

export type TenantSummary = Domain<
    Schema<"TenantSummary">,
    "payoutBankCode" | "payoutAccountMasked",
    { status: TenantStatus; subscriptionTier: string }
>;

export type ProvisionTenantInput = Input<
    Schema<"SystemTenantProvisioningRequest">
>;

/** What provisioning answers. `devInviteLink` comes on dev only; never show it. */
export type TenantProvisioned = Domain<
    Schema<"TenantProvisioned">,
    "adminInviteId" | "adminInviteExpiresAt" | "devInviteLink"
>;

/*
 * The Tenant Management screens (spec 0029), from the `/sys/tenants` wire
 * schemas. A tenant row is the dashboard's `PlatformTenant`: the wire sends the
 * same `TenantRow` to both.
 */

export type Tenant = PlatformTenant;
/** The row types this as plain text, so the values come from the edit form's body. */
export type OrganizationType = NonNullable<
    Schema<"TenantInput">["organizationType"]
>;

export type TenantUsage = Domain<Schema<"Usage">, "maxPatients" | "maxCarers">;

export type TenantDetail = Domain<
    Schema<"TenantDetail">,
    "provisionedByName" | "statusReason" | "statusDetails" | "statusChangedAt",
    { tenant: Tenant; usage: TenantUsage }
>;

export type TenantFeature = Domain<Schema<"Feature">, "key">;

/**
 * One entry of a tenant's subscription history. The contract gives no kind and
 * no status, so the Figma's two lists and Status column are left out.
 */
export type SubscriptionEvent = Domain<
    Schema<"Event">,
    "description" | "initiatedBy"
>;

export type Subscription = Domain<
    Schema<"Subscription">,
    "visitHoursCap" | "maxPatients" | "maxCarers" | "updatedBy" | "updatedAt",
    {
        tenant: Tenant;
        features: TenantFeature[];
        /** Newest first. */
        events: SubscriptionEvent[];
    }
>;

/** What Edit Tenant Record sends. */
export type TenantInput = Input<Schema<"TenantInput">>;
export type SubscriptionInput = Input<Schema<"SubscriptionInput">>;
/** What suspending and deactivating send. */
export type TenantStatusInput = Input<Schema<"TenantStatusInput">>;
/** What Record Payment sends. */
export type RecordPaymentInput = Input<Schema<"PaymentInput">>;
export type ExtendRenewalInput = Input<Schema<"ExtendInput">>;
