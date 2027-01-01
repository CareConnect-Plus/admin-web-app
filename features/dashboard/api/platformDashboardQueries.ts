import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import {
    platformDashboardApi,
    type TenantOverviewParams,
} from "@/features/dashboard/api/platformDashboardApi";
import { isAccessDenied, type ApiClientError } from "@/lib/api/errors";

/** Used until the API has sent its own `refreshMinutes`. */
const DEFAULT_REFRESH_MINUTES = 5;

/** How often to refresh, from the interval set in System Parameters. */
function refreshMs(minutes: number | undefined) {
    return (
        (minutes && minutes > 0 ? minutes : DEFAULT_REFRESH_MINUTES) * 60_000
    );
}

/**
 * A refused admin is not asked about again until the page reopens. Asking
 * would clear the refusal and show the loading layout each time.
 */
const unlessRefused = (query: { state: { error: ApiClientError | null } }) =>
    !isAccessDenied(query.state.error);

export const platformDashboardKeys = {
    all: ["dashboard", "PLATFORM"] as const,
    overview: () => [...platformDashboardKeys.all, "overview"] as const,
    tenants: (params: TenantOverviewParams) =>
        [...platformDashboardKeys.all, "tenants", params] as const,
};

/*
 * Both poll while the tab is visible. Never fresh, so coming back after
 * suspending a tenant asks again instead of showing its old status.
 */
export const platformDashboardQueries = {
    overview: () =>
        queryOptions({
            queryKey: platformDashboardKeys.overview(),
            queryFn: ({ signal }) => platformDashboardApi.overview(signal),
            staleTime: 0,
            refetchInterval: query =>
                unlessRefused(query) &&
                refreshMs(query.state.data?.refreshMinutes),
            refetchOnWindowFocus: unlessRefused,
            refetchOnReconnect: unlessRefused,
        }),

    /** Keeps the previous page on screen while the next one loads. */
    tenants: (params: TenantOverviewParams, refreshMinutes?: number) =>
        queryOptions({
            queryKey: platformDashboardKeys.tenants(params),
            queryFn: ({ signal }) =>
                platformDashboardApi.tenants(params, signal),
            placeholderData: keepPreviousData,
            staleTime: 0,
            refetchInterval: query =>
                unlessRefused(query) && refreshMs(refreshMinutes),
            refetchOnWindowFocus: unlessRefused,
            refetchOnReconnect: unlessRefused,
        }),
};
