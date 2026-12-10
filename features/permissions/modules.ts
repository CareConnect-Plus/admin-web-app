/*
 * The modules a role grants access to, in the shape `/auth/me` returns them
 * (spec 0005). A permission is a module plus an access level.
 *
 * ASSUMED: what each access level means, until the backend confirms it. The
 * levels are independent flags, never a ladder: `configure` does not imply
 * `write`.
 * - read: see the module's pages and data.
 * - write: everyday actions, such as create, edit, decide, invite, assign, and
 *   terminate a session.
 * - configure: change how the module works, such as role definitions and the
 *   permission matrix, defaults like the idle timeout, thresholds, rates, and
 *   gateways.
 */

/** The Platform portal's modules, confirmed on the live server. */
export const PLATFORM_MODULES = [
    "TENANT_MANAGEMENT",
    "SUBSCRIPTION_BILLING",
    "PLATFORM_MONITORING",
    "ACCESS_MANAGEMENT",
    "SYSTEM_CONFIGURATION",
    "SUPPORT_ESCALATION",
] as const;

/**
 * The Tenant portal's modules, from the wire enum on `ModulePermission.module`.
 * The wire lists every module in one enum without saying which portal owns
 * it; the two shared keys below stay an assumption.
 */
export const TENANT_MODULES = [
    "DASHBOARD",
    "CARE_STAFF",
    "PATIENT_CARE",
    "VISITS_OPERATIONS",
    "CLINICAL_MANAGEMENT",
    "FINANCE",
    "TRAINING_LMS",
    "COMPLIANCE",
    "COMMUNICATION",
    "REPORTS_ANALYTICS",
    "SUPPORT",
    "ACCESS_MANAGEMENT", // ASSUMED: tenant module key, same as platform
    "SYSTEM_CONFIGURATION", // ASSUMED: tenant module key, same as platform
] as const;

export type ModuleKey =
    (typeof PLATFORM_MODULES)[number] | (typeof TENANT_MODULES)[number];

/** Every module once: the two shared keys count once. */
export const MODULE_KEYS: readonly ModuleKey[] = [
    ...new Set<ModuleKey>([...PLATFORM_MODULES, ...TENANT_MODULES]),
];

/** Display names, the same text as the API's `label`. */
export const MODULE_LABELS: Record<ModuleKey, string> = {
    TENANT_MANAGEMENT: "Tenant Management",
    SUBSCRIPTION_BILLING: "Subscription & Billing",
    PLATFORM_MONITORING: "Platform Monitoring",
    ACCESS_MANAGEMENT: "Access Management",
    SYSTEM_CONFIGURATION: "System Configuration",
    SUPPORT_ESCALATION: "Support & Escalation",
    DASHBOARD: "Dashboard",
    CARE_STAFF: "Care & Staff",
    PATIENT_CARE: "Patient & Care", // ASSUMED: tenant module label
    VISITS_OPERATIONS: "Visits & Operations", // ASSUMED: tenant module label
    CLINICAL_MANAGEMENT: "Clinical Management", // ASSUMED: tenant module label
    FINANCE: "Finance", // ASSUMED: tenant module label
    TRAINING_LMS: "Training & LMS", // ASSUMED: tenant module label
    COMPLIANCE: "Compliance", // ASSUMED: tenant module label
    COMMUNICATION: "Communication", // ASSUMED: tenant module label
    REPORTS_ANALYTICS: "Reports & Analytics", // ASSUMED: tenant module label
    SUPPORT: "Support", // ASSUMED: tenant module label
};

export function isModuleKey(value: string): value is ModuleKey {
    return (MODULE_KEYS as readonly string[]).includes(value);
}

/** The three flags on each module. ASSUMED: their meaning (see the top of this file). */
export const ACCESS_LEVELS = ["read", "write", "configure"] as const;

export type AccessLevel = (typeof ACCESS_LEVELS)[number];
