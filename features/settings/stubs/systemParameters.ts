/*
 * Stand in data for System Parameters (spec 0019), copied from the Figma
 * (node 4604:119798). It goes when the endpoints exist.
 */

/** Every platform wide parameter, as a whole number of its unit. */
export type SystemParameters = {
    superAdminSessionTimeout: number;
    tenantAdminSessionTimeout: number;
    superAdminInviteExpiry: number;
    tenantInviteExpiry: number;
    subscriptionGracePeriod: number;
    bleInactivityThreshold: number;
    dashboardRefreshInterval: number;
    l1EscalationThreshold: number;
    l2EscalationThreshold: number;
    l3EscalationThreshold: number;
};

export const SYSTEM_PARAMETERS_STUB: SystemParameters = {
    superAdminSessionTimeout: 30, // STUB:
    tenantAdminSessionTimeout: 60, // STUB:
    superAdminInviteExpiry: 24, // STUB:
    tenantInviteExpiry: 14, // STUB:
    subscriptionGracePeriod: 7, // STUB:
    bleInactivityThreshold: 12, // STUB:
    dashboardRefreshInterval: 1, // STUB:
    l1EscalationThreshold: 2, // STUB:
    l2EscalationThreshold: 8, // STUB:
    l3EscalationThreshold: 24, // STUB:
};

/** Admins signed in right now, by portal. */
export const ACTIVE_ADMIN_SESSIONS_STUB = {
    superAdmin: 18, // STUB:
    tenantAdmin: 124, // STUB:
};
