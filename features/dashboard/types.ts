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
