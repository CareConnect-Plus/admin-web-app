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

/** The signed in admin. */
export type AdminUser = {
    id: string;
    name: string;
    email: string;
    role: AdminRole;
    /** What this admin may see and do (spec 0003). */
    permissions: Permission[];
};
