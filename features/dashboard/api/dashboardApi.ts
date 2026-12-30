import type {
    ActiveVisitRow,
    DashboardOverview,
} from "@/features/dashboard/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The Tenant Dashboard calls. The path is fixed to the tenant prefix, not
 * `adminPath`: `/sys/dashboard` is a different endpoint with other fields.
 */
const DASHBOARD_PATH = "/api/v1/admin/tenant/dashboard";

export type ActiveVisitsParams = {
    /** 0 based, as the API counts. */
    page: number;
    size: number;
};

export const dashboardApi = {
    /** The cards and charts. Needs Read on Dashboard. */
    async overview(signal?: AbortSignal): Promise<DashboardOverview> {
        const { data } = await apiClient.get<DashboardOverview>(
            DASHBOARD_PATH,
            { signal },
        );
        return data;
    },

    /** One page of visits with a carer on site now. */
    async activeVisits(
        params: ActiveVisitsParams,
        signal?: AbortSignal,
    ): Promise<Page<ActiveVisitRow>> {
        const { data } = await apiClient.get<Page<ActiveVisitRow>>(
            `${DASHBOARD_PATH}/active-visits`,
            { params, signal },
        );
        return data;
    },
};
