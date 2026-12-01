import type { Permission } from "@/features/permissions/types";

/**
 * The seven admin roles from the FRD. Feature 2 (shared domain types) takes
 * these over once the API contract exists.
 */
export type AdminRole =
    | "SUPER_ADMIN"
    | "CLINICAL_MANAGER"
    | "FINANCE_MANAGER"
    | "KYC_OFFICER"
    | "SUPERVISOR_MANAGER"
    | "SUPPORT_AGENT"
    | "READ_ONLY_VIEWER";

/**
 * Which portal the admin works in (spec 0004): the Platform console that runs
 * CareConnect as a service, or a care organisation's Tenant portal. It picks
 * the sidebar; permissions then filter it.
 */
export type AdminPortal = "platform" | "tenant";

/** The signed in admin. */
export type AdminUser = {
    id: string;
    name: string;
    email: string;
    role: AdminRole;
    portal: AdminPortal;
    /** What this admin may see and do (spec 0003). */
    permissions: Permission[];
};
