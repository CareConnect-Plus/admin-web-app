import type { SystemParametersView } from "@/features/settings/types";

/** STUB: the values in the Figma (node 4604:119798). */
export const seedSystemParameters = (): SystemParametersView => ({
    values: {
        superAdminTimeoutMinutes: 30,
        tenantAdminTimeoutMinutes: 60,
        superAdminInviteHours: 24,
        tenantInviteDays: 14,
        gracePeriodDays: 7,
        bleInactivityHours: 12,
        dashboardRefreshMinutes: 1,
        l1EscalationHours: 2,
        l2EscalationHours: 8,
        l3EscalationHours: 24,
    },
    activeSuperAdminSessions: 18,
    activeTenantAdminSessions: 124,
});
