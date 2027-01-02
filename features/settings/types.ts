import type { Tenant, TenantUsage } from "@/features/tenants/types";
import type { Domain, Schema } from "@/lib/api/types";

/**
 * ASSUMED: what the backend is asked to add to the organisation, under the names
 * and types the platform side already has (spec 0032, slice 2). Until it does,
 * every one is missing. The contact and the counts are for the built in Tenant
 * Admin only.
 */
export type ComingDetails = Pick<
    Tenant,
    | "reference"
    | "status"
    | "organizationType"
    | "subdomain"
    | "contactName"
    | "contactEmail"
    | "contactPhone"
> &
    Pick<
        TenantUsage,
        "activePatients" | "activeCarers" | "visitsToday" | "visitsYesterday"
    >;

/**
 * The signed in admin's own organisation and its plan (spec 0032). A null limit
 * means no limit. `features` are the plan's feature keys; nothing reads them
 * yet.
 */
export type Organization = Domain<
    Schema<"Allowed">,
    | "planCode"
    | "planName"
    | "visitHoursCap"
    | "maxPatients"
    | "maxCarers"
    | "renewalDate"
> &
    Partial<ComingDetails>;
