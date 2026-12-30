import type { PlatformTenant } from "@/features/dashboard/types";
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
 * One entry of a tenant's subscription history. ASSUMED: `kind` and `status`.
 * The Figma draws two lists and a Status column, and the contract has one list
 * without either field.
 */
export type SubscriptionEvent = Domain<
    Schema<"Event">,
    "description" | "initiatedBy"
> & {
    kind: "CONFIGURATION" | "RENEWAL";
    status: "SUCCESSFUL" | "DELIVERED" | null;
};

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

/** Everything the detail page shows: the detail and subscription responses. */
export type TenantRecord = TenantDetail & {
    subscription: Pick<
        Subscription,
        | "visitHoursCap"
        | "maxPatients"
        | "maxCarers"
        | "features"
        | "gracePeriodDays"
        | "updatedBy"
        | "updatedAt"
        | "events"
    >;
};

/** What Edit Tenant Record sends. */
export type TenantInput = Input<Schema<"TenantInput">>;
export type SubscriptionInput = Input<Schema<"SubscriptionInput">>;
/** What suspending and deactivating send. */
export type TenantStatusInput = Input<Schema<"TenantStatusInput">>;
export type ExtendRenewalInput = Input<Schema<"ExtendInput">>;
