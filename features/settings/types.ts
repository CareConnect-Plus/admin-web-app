import type { Tenant, TenantUsage } from "@/features/tenants/types";
import type { Domain, Input, Schema } from "@/lib/api/types";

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

/** Every platform wide parameter, as the wire names them (spec 0019). */
export const SYSTEM_PARAMETER_NAMES = [
    "superAdminTimeoutMinutes",
    "tenantAdminTimeoutMinutes",
    "superAdminInviteHours",
    "tenantInviteDays",
    "gracePeriodDays",
    "bleInactivityHours",
    "dashboardRefreshMinutes",
    "l1EscalationHours",
    "l2EscalationHours",
    "l3EscalationHours",
] as const satisfies readonly (keyof Schema<"Parameters">)[];

export type SystemParameterName = (typeof SYSTEM_PARAMETER_NAMES)[number];

/** Whole numbers of the unit in each name. Null when the API sends no value. */
export type SystemParameters = Domain<
    Schema<"Parameters">,
    keyof Schema<"Parameters">
>;

/** A save must send all ten, though the contract marks each as optional. */
export type SystemParametersInput = Required<Input<Schema<"Parameters">>>;

/** The parameters, and how many admins are signed in right now. */
export type SystemParametersView = Domain<
    Schema<"ParametersView">,
    never,
    { values: SystemParameters }
>;
