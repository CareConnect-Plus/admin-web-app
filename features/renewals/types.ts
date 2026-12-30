import type { PlatformTenant } from "@/features/dashboard/types";
import type { Domain, Schema } from "@/lib/api/types";

/*
 * Subscription Renewals domain types, from the `/sys/renewals` wire schemas
 * (spec 0021).
 */

/** The four figures above the table. */
export type RenewalCounts = Domain<Schema<"RenewalCards">>;

/** One tenant's subscription: the `TenantRow` fields this screen shows. */
export type RenewalRow = Pick<
    PlatformTenant,
    | "id"
    | "reference"
    | "name"
    | "planCode"
    | "planName"
    | "renewalMethod"
    | "renewalDate"
    | "paymentStatus"
    | "subscriptionStatus"
>;

export type RenewalMethod = NonNullable<RenewalRow["renewalMethod"]>;
export type PaymentStatus = NonNullable<RenewalRow["paymentStatus"]>;
export type SubscriptionStatus = NonNullable<RenewalRow["subscriptionStatus"]>;
