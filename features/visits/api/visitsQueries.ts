import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import {
    visitsApi,
    type VisitListParams,
} from "@/features/visits/api/visitsApi";

/** How often the live map refreshes until the API says (`refreshSeconds`). */
export const LIVE_REFRESH_SECONDS = 30;

/** Query keys for Visits & Operations, rooted at `["visits"]`. */
export const visitsKeys = {
    all: ["visits"] as const,
    summary: () => [...visitsKeys.all, "summary"] as const,
    list: (params: VisitListParams) =>
        [...visitsKeys.all, "list", params] as const,
    detail: (visitId: string) =>
        [...visitsKeys.all, "detail", visitId] as const,
    liveMap: (area: string | null) =>
        [...visitsKeys.all, "live-map", area] as const,
};

export const visitsQueries = {
    summary: () =>
        queryOptions({
            queryKey: visitsKeys.summary(),
            queryFn: ({ signal }) => visitsApi.summary(signal),
        }),
    /** Keeps the previous page on screen while the next one loads. */
    list: (params: VisitListParams) =>
        queryOptions({
            queryKey: visitsKeys.list(params),
            queryFn: ({ signal }) => visitsApi.list(params, signal),
            placeholderData: keepPreviousData,
        }),
    detail: (visitId: string) =>
        queryOptions({
            queryKey: visitsKeys.detail(visitId),
            queryFn: ({ signal }) => visitsApi.detail(visitId, signal),
        }),
    /** Polls while the tab is visible, as often as the API asks. */
    liveMap: (area: string | null) =>
        queryOptions({
            queryKey: visitsKeys.liveMap(area),
            queryFn: ({ signal }) => visitsApi.liveMap(area, signal),
            placeholderData: keepPreviousData,
            staleTime: 0,
            refetchInterval: ({ state }) =>
                (state.data?.refreshSeconds || LIVE_REFRESH_SECONDS) * 1000,
            refetchIntervalInBackground: false,
        }),
};
