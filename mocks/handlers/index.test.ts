import { describe, expect, it } from "vitest";

import type { ApiConfig } from "@/lib/api/config";
import { API_GROUP_NAMES } from "@/lib/api/groups";
import { adminsHandlers } from "@/mocks/handlers/admins";
import { announcementsHandlers } from "@/mocks/handlers/announcements";
import { authHandlers } from "@/mocks/handlers/auth";
import { handlersByGroup, mockedHandlers } from "@/mocks/handlers";
import { billingRatesHandlers } from "@/mocks/handlers/billingRates";
import { clinicalHandlers } from "@/mocks/handlers/clinical";
import { complianceHandlers } from "@/mocks/handlers/compliance";
import { messagesHandlers } from "@/mocks/handlers/messages";
import { monitoringHandlers } from "@/mocks/handlers/monitoring";
import { organizationHandlers } from "@/mocks/handlers/organization";
import { patientsHandlers } from "@/mocks/handlers/patients";
import { platformSettingsHandlers } from "@/mocks/handlers/platformSettings";
import { pickersHandlers } from "@/mocks/handlers/pickers";
import { financeHandlers } from "@/mocks/handlers/finance";
import { platformDashboardHandlers } from "@/mocks/handlers/platformDashboard";
import { plansHandlers } from "@/mocks/handlers/plans";
import { profileHandlers } from "@/mocks/handlers/profile";
import { renewalsHandlers } from "@/mocks/handlers/renewals";
import { reportsHandlers } from "@/mocks/handlers/reports";
import { rolesHandlers } from "@/mocks/handlers/roles";
import { sessionsHandlers } from "@/mocks/handlers/sessions";
import { staffHandlers } from "@/mocks/handlers/staff";
import { supportHandlers } from "@/mocks/handlers/support";
import { tenantsHandlers } from "@/mocks/handlers/tenants";
import { trainingHandlers } from "@/mocks/handlers/training";
import { visitsHandlers } from "@/mocks/handlers/visits";

// covers: spec 0006 AC-15 (only the mocked groups get handlers)

const config = (realGroups: ApiConfig["realGroups"]): ApiConfig => ({
    baseUrl: "http://api.test",
    realGroups,
    mockLatencyMs: 0,
    appEnv: "development",
});

describe("mockedHandlers", () => {
    it("has an entry for every API group", () => {
        expect(Object.keys(handlersByGroup).sort()).toEqual(
            [...API_GROUP_NAMES].sort(),
        );
    });

    it("returns every group's handlers when nothing is real", () => {
        expect(mockedHandlers(config([]))).toEqual([
            ...authHandlers,
            ...rolesHandlers,
            ...sessionsHandlers,
            ...patientsHandlers,
            ...visitsHandlers,
            ...pickersHandlers,
            ...tenantsHandlers,
            ...plansHandlers,
            ...billingRatesHandlers,
            ...renewalsHandlers,
            ...clinicalHandlers,
            ...financeHandlers,
            ...staffHandlers,
            ...platformDashboardHandlers,
            ...supportHandlers,
            ...messagesHandlers,
            ...adminsHandlers,
            ...profileHandlers,
            ...complianceHandlers,
            ...monitoringHandlers,
            ...reportsHandlers,
            ...organizationHandlers,
            ...announcementsHandlers,
            ...trainingHandlers,
            ...platformSettingsHandlers,
        ]);
    });

    it("leaves out the handlers of real groups", () => {
        expect(mockedHandlers(config(["auth"]))).toEqual([
            ...rolesHandlers,
            ...sessionsHandlers,
            ...patientsHandlers,
            ...visitsHandlers,
            ...pickersHandlers,
            ...tenantsHandlers,
            ...plansHandlers,
            ...billingRatesHandlers,
            ...renewalsHandlers,
            ...clinicalHandlers,
            ...financeHandlers,
            ...staffHandlers,
            ...platformDashboardHandlers,
            ...supportHandlers,
            ...messagesHandlers,
            ...adminsHandlers,
            ...profileHandlers,
            ...complianceHandlers,
            ...monitoringHandlers,
            ...reportsHandlers,
            ...organizationHandlers,
            ...announcementsHandlers,
            ...trainingHandlers,
            ...platformSettingsHandlers,
        ]);
    });

    it("returns no handlers when every group is real", () => {
        expect(mockedHandlers(config([...API_GROUP_NAMES]))).toEqual([]);
    });
});
