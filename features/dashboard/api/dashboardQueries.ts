import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import {
    dashboardApi,
    type ActiveVisitsParams,
} from "@/features/dashboard/api/dashboardApi";

/** The figures and the live visit table refresh this often, as sessions do. */
export const DASHBOARD_REFETCH_MS = 30_000;

export const dashboardKeys = {
    all: ["dashboard", "TENANT"] as const,
    overview: () => [...dashboardKeys.all, "overview"] as const,
    activeVisits: (params: ActiveVisitsParams) =>
        [...dashboardKeys.all, "active-visits", params] as const,
};

/** Polls while the tab is visible; coming back refetches once. */
const polling = {
    staleTime: DASHBOARD_REFETCH_MS,
    refetchInterval: DASHBOARD_REFETCH_MS,
    refetchIntervalInBackground: false,
} as const;

export const dashboardQueries = {
    overview: () =>
        queryOptions({
            queryKey: dashboardKeys.overview(),
            queryFn: ({ signal }) => dashboardApi.overview(signal),
            ...polling,
        }),

    /** Keeps the previous page on screen while the next one loads. */
    activeVisits: (params: ActiveVisitsParams) =>
        queryOptions({
            queryKey: dashboardKeys.activeVisits(params),
            queryFn: ({ signal }) => dashboardApi.activeVisits(params, signal),
            placeholderData: keepPreviousData,
            ...polling,
        }),
};
