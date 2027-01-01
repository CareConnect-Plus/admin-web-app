import type {
    PlatformDashboard,
    PlatformTenantStatus,
    TenantOverviewRow,
} from "@/features/dashboard/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The Super Admin Dashboard calls. The path is fixed to the platform prefix,
 * not `adminPath`: `/tenant/dashboard` is a different endpoint with other
 * fields (see `dashboardApi.ts`).
 */
const DASHBOARD_PATH = "/api/v1/admin/sys/dashboard";

export type TenantOverviewParams = {
    /** Leave out for every status. */
    status?: PlatformTenantStatus;
    /** A plan code. */
    plan?: string;
    /** 0 based, as the API counts. */
    page: number;
    size: number;
};

export const platformDashboardApi = {
    /** The cards, the expiry alerts and the carer shifts. */
    async overview(signal?: AbortSignal): Promise<PlatformDashboard> {
        const { data } = await apiClient.get<PlatformDashboard>(
            DASHBOARD_PATH,
            { signal },
        );
        return data;
    },

    /** One page of the Tenant Overview table. */
    async tenants(
        params: TenantOverviewParams,
        signal?: AbortSignal,
    ): Promise<Page<TenantOverviewRow>> {
        const { data } = await apiClient.get<Page<TenantOverviewRow>>(
            `${DASHBOARD_PATH}/tenants`,
            { params, signal },
        );
        // The contract does not promise `tenant`, and a row without one has
        // nothing to show.
        return { ...data, items: data.items.filter(row => row.tenant) };
    },
};
