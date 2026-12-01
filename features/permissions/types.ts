/**
 * Every permission an admin can hold, as `<area>.<action>`. Any action other
 * than `view` is a write action. This catalog is assumed (spec 0003) until
 * product confirms it; feature 2 moves it into the shared domain types.
 */
export const PERMISSIONS = [
    "kyc.view",
    "kyc.decide",
    "users.view",
    "users.freeze",
    "users.deactivate",
    "roles.view",
    "roles.manage",
    "admins.view",
    "admins.manage",
    "supervisors.view",
    "supervisors.manage",
    "intake.view",
    "intake.decide",
    "plans.view",
    "plans.manage",
    "visits.view",
    "incidents.view",
    "incidents.manage",
    "emar.view",
    "matching.view",
    "matching.manage",
    "devices.view",
    "devices.manage",
    "finance.view",
    "payroll.view",
    "payroll.disburse",
    "fx.view",
    "fx.manage",
    "gateways.view",
    "gateways.manage",
    "audit.view",
    "reports.view",
    "reports.generate",
    "analytics.view",
    "tickets.view",
    "tickets.manage",
    "config.view",
    "config.manage",
    // Platform portal areas (spec 0004, assumed until product confirms).
    "tenants.view",
    "billing.view",
    "monitoring.view",
    "escalations.view",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/** One permission, or "at least one of these". */
export type PermissionCheck = Permission | { anyOf: readonly Permission[] };
