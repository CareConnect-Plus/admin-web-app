import type { Domain, Schema } from "@/lib/api/types";

/**
 * One headline figure and the same figure for the days before (spec 0023).
 * `changePercent` is null when there was nothing before to compare with.
 */
export type Metric = Domain<
    Schema<"Metric">,
    "value" | "previous" | "changePercent"
>;

/** Completed visits across every tenant on one day. */
export type VisitTrendPoint = Domain<Schema<"PlatformTrendPoint">, "date">;

/** How many organizations are in each state. */
export type TenantMix = Domain<Schema<"Mix">>;

/** Of a plan's active organizations, how many used each feature. */
export type PlanAdoption = Domain<Schema<"Adoption">, "planCode">;

/** The platform's operational metrics for one range of days. */
export type OperationalMetrics = Domain<
    Schema<"Metrics">,
    never,
    {
        activePatients: Metric | null;
        activeCarers: Metric | null;
        visitsCompleted: Metric | null;
        newTenants: Metric | null;
        averageVisitsPerTenant: Metric | null;
        activeUsers: Metric | null;
        trend: VisitTrendPoint[];
        tenantMix: TenantMix | null;
        adoption: PlanAdoption[];
    }
>;
