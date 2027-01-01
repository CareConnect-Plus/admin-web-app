import type { Domain, Schema } from "@/lib/api/types";

/*
 * Tenant Dashboard domain types, built from the wire schemas (spec 0005). The
 * contract marks each field it always sends; the rest can be null.
 */

export type VisitCapUsage = Domain<
    Schema<"VisitCapUsage">,
    | "planTier"
    | "cap"
    | "remaining"
    | "utilisationPercent"
    | "cycleStart"
    | "cycleEnd"
>;

export type CarersOnShift = Domain<Schema<"CarersOnShift">>;

/** Everything above the Active Visits Monitor. */
export type DashboardOverview = Domain<
    Schema<"Dashboard">,
    "generatedAt",
    { visitCap: VisitCapUsage | null; carers: CarersOnShift | null }
>;

export type VisitCarer = Domain<Schema<"TenantOperationsPerson">, "avatarUrl">;

/**
 * One visit with a carer on site now. `actualMinutes` is null until check out,
 * and `status` stays an open string, as on the wire.
 */
export type ActiveVisitRow = Domain<
    Schema<"VisitRow">,
    | "visitRef"
    | "patientId"
    | "patientName"
    | "patientCode"
    | "serviceType"
    | "scheduledStart"
    | "scheduledEnd"
    | "actualMinutes",
    { carer: VisitCarer | null }
>;

/*
 * Platform (Super Admin) Dashboard domain types, from the `/sys/dashboard`
 * wire schemas.
 */

export const PLATFORM_TENANT_STATUSES = [
    "ACTIVE",
    "INACTIVE",
    "SUSPENDED",
    "DEACTIVATED",
] as const satisfies readonly Schema<"TenantRow">["status"][];

export type PlatformTenantStatus = (typeof PLATFORM_TENANT_STATUSES)[number];

export type TenantCounts = Domain<Schema<"TenantCards">>;

/** A tenant organisation with its plan and renewal. */
export type PlatformTenant = Domain<
    Schema<"TenantRow">,
    | "slug"
    | "organizationType"
    | "subdomain"
    | "contactName"
    | "contactEmail"
    | "contactPhone"
    | "planCode"
    | "planName"
    | "monthlyFee"
    | "startDate"
    | "renewalDate"
    | "daysLeft"
    | "renewalMethod"
    | "billingCycle"
    | "paymentStatus"
    | "subscriptionStatus"
    | "lastPaymentOn"
>;

/** Everything above the Tenant Overview table. The contract may leave out `tenants`. */
export type PlatformDashboard = Domain<
    Schema<"PlatformDashboard">,
    "onShiftPercent" | "asOf",
    { tenants: TenantCounts | null; expiringSoon: PlatformTenant[] }
>;

/** One row of the Tenant Overview table. */
export type TenantOverviewRow = Domain<
    Schema<"OverviewRow">,
    "lastActivityAt",
    { tenant: PlatformTenant }
>;
