import type { PlatformTenant } from "@/features/dashboard/types";
import type { Domain, Schema } from "@/lib/api/types";

/*
 * Subscription Renewals domain types, from the `/sys/renewals` wire schemas
 * (spec 0021).
 */

/** The four figures above the table. */
export type RenewalCounts = Domain<Schema<"RenewalCards">>;

/** One tenant's subscription: the same `TenantRow` the tenant lists use. */
export type RenewalRow = PlatformTenant;

export type RenewalMethod = NonNullable<RenewalRow["renewalMethod"]>;
export type PaymentStatus = NonNullable<RenewalRow["paymentStatus"]>;
export type SubscriptionStatus = NonNullable<RenewalRow["subscriptionStatus"]>;
