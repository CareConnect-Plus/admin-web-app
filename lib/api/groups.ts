/*
 * The endpoint groups (spec 0006 AC-15). Each group owns the path prefixes
 * listed here, and `NEXT_PUBLIC_API_REAL` names the groups that go to the real
 * backend. Every other group is answered by its MSW handlers in
 * `mocks/handlers/<group>.ts`.
 *
 * A new feature adds its group here, with both portal prefixes where the
 * backend has both.
 *
 * The Tenant Dashboard (`features/dashboard/api/dashboardApi.ts`) is left out
 * on purpose: it has no mock data and always calls the real backend.
 */

export const API_GROUPS = {
    auth: ["/api/v1/admin/auth"],
    roles: ["/api/v1/admin/sys/roles", "/api/v1/admin/tenant/roles"],
    sessions: ["/api/v1/admin/sys/sessions", "/api/v1/admin/tenant/sessions"],
    patients: ["/api/v1/admin/tenant/patients"],
    visits: ["/api/v1/admin/tenant/visits"],
    pickers: ["/api/v1/admin/tenant/options"],
    tenants: ["/api/v1/admin/sys/tenants"],
    plans: ["/api/v1/admin/sys/plans"],
    billingRates: ["/api/v1/admin/sys/billing-rates"],
    renewals: ["/api/v1/admin/sys/renewals"],
    clinical: ["/api/v1/admin/tenant/clinical"],
    finance: ["/api/v1/admin/tenant/finance"],
    staff: ["/api/v1/admin/tenant/staff"],
    platformDashboard: ["/api/v1/admin/sys/dashboard"],
    support: ["/api/v1/admin/sys/support", "/api/v1/admin/tenant/support"],
    messages: ["/api/v1/admin/tenant/messages"],
    admins: ["/api/v1/admin/sys/admins"],
    profile: ["/api/v1/admin/sys/profile"],
    compliance: ["/api/v1/admin/tenant/compliance"],
    // API group 23: Platform Health, Operational Metrics and the audit log.
    monitoring: [
        "/api/v1/admin/sys/monitoring",
        "/api/v1/admin/sys/metrics",
        "/api/v1/admin/sys/audit-logs",
    ],
    reports: ["/api/v1/admin/tenant/reports"],
    organization: ["/api/v1/admin/tenant/organization"],
    // API group 25: platform announcements and the templates of automated emails.
    announcements: [
        "/api/v1/admin/sys/announcements",
        "/api/v1/admin/sys/notification-templates",
    ],
    training: ["/api/v1/admin/tenant/training"],
    // API group 24: System Parameters. Regulatory settings is still on stubs.
    platformSettings: ["/api/v1/admin/sys/settings"],
} as const satisfies Record<string, readonly string[]>;

export type ApiGroup = keyof typeof API_GROUPS;

export const API_GROUP_NAMES = Object.keys(API_GROUPS) as ApiGroup[];

export function isApiGroup(name: string): name is ApiGroup {
    return Object.hasOwn(API_GROUPS, name);
}
