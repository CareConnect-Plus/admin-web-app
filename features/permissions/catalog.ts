import type { AdminPortal, AdminRole } from "@/features/auth/types";
import { PERMISSIONS, type Permission } from "@/features/permissions/types";

/** Display names for each portal (spec 0004). */
export const PORTAL_LABELS: Record<AdminPortal, string> = {
    platform: "Platform",
    tenant: "Tenant",
};

/** Display names for each role (the stub user names, and feature 6's header). */
export const ROLE_LABELS: Record<AdminRole, string> = {
    SUPER_ADMIN: "Super Admin",
    CLINICAL_MANAGER: "Clinical Manager",
    FINANCE_MANAGER: "Finance Manager",
    KYC_OFFICER: "KYC Officer",
    SUPERVISOR_MANAGER: "Supervisor Manager",
    SUPPORT_AGENT: "Support Agent",
    READ_ONLY_VIEWER: "Read Only Viewer",
};

/**
 * Read Only Viewer sees every tenant area except role, admin and system
 * settings, and never the Platform areas (spec 0004).
 */
const READ_ONLY_EXCLUDED: readonly Permission[] = [
    "roles.view",
    "admins.view",
    "config.view",
    "tenants.view",
    "billing.view",
    "monitoring.view",
    "escalations.view",
];

/**
 * Each role's starting permissions (assumed in spec 0003 until product
 * confirms). Used by the sign in stub now, and by role management later.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<
    AdminRole,
    readonly Permission[]
> = {
    SUPER_ADMIN: [...PERMISSIONS],
    CLINICAL_MANAGER: [
        "intake.view",
        "intake.decide",
        "visits.view",
        "incidents.view",
        "incidents.manage",
        "emar.view",
        "matching.view",
        "matching.manage",
        "devices.view",
        "devices.manage",
        "users.view",
        "reports.view",
        "analytics.view",
    ],
    FINANCE_MANAGER: [
        "finance.view",
        "payroll.view",
        "payroll.disburse",
        "fx.view",
        "fx.manage",
        "gateways.view",
        "gateways.manage",
        "plans.view",
        "reports.view",
        "reports.generate",
        "analytics.view",
        "users.view",
    ],
    KYC_OFFICER: ["kyc.view", "kyc.decide", "users.view"],
    SUPERVISOR_MANAGER: [
        "supervisors.view",
        "supervisors.manage",
        "users.view",
        "visits.view",
    ],
    SUPPORT_AGENT: ["tickets.view", "tickets.manage", "users.view"],
    READ_ONLY_VIEWER: PERMISSIONS.filter(
        permission =>
            permission.endsWith(".view") &&
            !READ_ONLY_EXCLUDED.includes(permission),
    ),
};
