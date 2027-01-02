import type { RequestHandler } from "msw";

import { isGroupMocked, type ApiConfig, apiConfig } from "@/lib/api/config";
import type { ApiGroup } from "@/lib/api/groups";
import { adminsHandlers } from "@/mocks/handlers/admins";
import { announcementsHandlers } from "@/mocks/handlers/announcements";
import { authHandlers } from "@/mocks/handlers/auth";
import { billingRatesHandlers } from "@/mocks/handlers/billingRates";
import { clinicalHandlers } from "@/mocks/handlers/clinical";
import { complianceHandlers } from "@/mocks/handlers/compliance";
import { financeHandlers } from "@/mocks/handlers/finance";
import { messagesHandlers } from "@/mocks/handlers/messages";
import { monitoringHandlers } from "@/mocks/handlers/monitoring";
import { organizationHandlers } from "@/mocks/handlers/organization";
import { patientsHandlers } from "@/mocks/handlers/patients";
import { pickersHandlers } from "@/mocks/handlers/pickers";
import { platformDashboardHandlers } from "@/mocks/handlers/platformDashboard";
import { platformSettingsHandlers } from "@/mocks/handlers/platformSettings";
import { plansHandlers } from "@/mocks/handlers/plans";
import { profileHandlers } from "@/mocks/handlers/profile";
import { renewalsHandlers } from "@/mocks/handlers/renewals";
import { reportsHandlers } from "@/mocks/handlers/reports";
import { rolesHandlers } from "@/mocks/handlers/roles";
import { sessionsHandlers } from "@/mocks/handlers/sessions";
import { supportHandlers } from "@/mocks/handlers/support";
import { staffHandlers } from "@/mocks/handlers/staff";
import { tenantsHandlers } from "@/mocks/handlers/tenants";
import { trainingHandlers } from "@/mocks/handlers/training";
import { visitsHandlers } from "@/mocks/handlers/visits";

/** Every group's handlers. A new group adds its entry here. */
export const handlersByGroup: Record<ApiGroup, RequestHandler[]> = {
    auth: authHandlers,
    roles: rolesHandlers,
    sessions: sessionsHandlers,
    patients: patientsHandlers,
    visits: visitsHandlers,
    pickers: pickersHandlers,
    tenants: tenantsHandlers,
    plans: plansHandlers,
    billingRates: billingRatesHandlers,
    renewals: renewalsHandlers,
    clinical: clinicalHandlers,
    finance: financeHandlers,
    staff: staffHandlers,
    platformDashboard: platformDashboardHandlers,
    support: supportHandlers,
    messages: messagesHandlers,
    admins: adminsHandlers,
    profile: profileHandlers,
    compliance: complianceHandlers,
    monitoring: monitoringHandlers,
    reports: reportsHandlers,
    organization: organizationHandlers,
    announcements: announcementsHandlers,
    training: trainingHandlers,
    platformSettings: platformSettingsHandlers,
};

/** The handlers of the groups that are not real (spec 0006 AC-15). */
export function mockedHandlers(
    config: ApiConfig = apiConfig,
): RequestHandler[] {
    return (Object.keys(handlersByGroup) as ApiGroup[])
        .filter(group => isGroupMocked(group, config))
        .flatMap(group => handlersByGroup[group]);
}
