import type {
    SystemParameters,
    SystemParametersInput,
    SystemParametersView,
} from "@/features/settings/types";
import { apiClient } from "@/lib/api/client";
import type { Schema } from "@/lib/api/types";

/*
 * The System Parameters calls (spec 0019), on the platform portal only.
 * ASSUMED: reading needs `SYSTEM_CONFIGURATION.read` and saving `write`.
 */
const PARAMETERS = "/api/v1/admin/sys/settings/parameters";

/** The contract lets any value be missing. Here a missing one is null. */
const complete = ({
    values,
    ...counts
}: Schema<"ParametersView">): SystemParametersView => ({
    ...counts,
    values: {
        superAdminTimeoutMinutes: values?.superAdminTimeoutMinutes ?? null,
        tenantAdminTimeoutMinutes: values?.tenantAdminTimeoutMinutes ?? null,
        superAdminInviteHours: values?.superAdminInviteHours ?? null,
        tenantInviteDays: values?.tenantInviteDays ?? null,
        gracePeriodDays: values?.gracePeriodDays ?? null,
        bleInactivityHours: values?.bleInactivityHours ?? null,
        dashboardRefreshMinutes: values?.dashboardRefreshMinutes ?? null,
        l1EscalationHours: values?.l1EscalationHours ?? null,
        l2EscalationHours: values?.l2EscalationHours ?? null,
        l3EscalationHours: values?.l3EscalationHours ?? null,
    } satisfies SystemParameters,
});

export const systemParametersApi = {
    async get(signal?: AbortSignal): Promise<SystemParametersView> {
        const { data } = await apiClient.get<Schema<"ParametersView">>(
            PARAMETERS,
            { signal },
        );
        return complete(data);
    },
    /** Saves all ten values. Answers with the saved ones. */
    async save(input: SystemParametersInput): Promise<SystemParametersView> {
        const { data } = await apiClient.put<Schema<"ParametersView">>(
            PARAMETERS,
            input,
        );
        return complete(data);
    },
};
