import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import {
    visitsApi,
    type VisitListParams,
} from "@/features/visits/api/visitsApi";
import { isAccessDenied } from "@/lib/api/errors";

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
    liveMap: () => [...visitsKeys.all, "live-map"] as const,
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
    /**
     * Refreshes as often as the API asks, hidden tab included, until `paused`
     * or the API refuses access (spec 0017 AC-8, AC-15, AC-16).
     */
    liveMap: ({ paused = false }: { paused?: boolean } = {}) =>
        queryOptions({
            queryKey: visitsKeys.liveMap(),
            queryFn: ({ signal }) => visitsApi.liveMap(signal),
            staleTime: 0,
            // A retry waits until the tab is visible, which would hold up
            // every later refresh. The next refresh is the retry.
            retry: false,
            // Being offline is a failure to report, not a silent wait.
            networkMode: "always",
            refetchOnReconnect: false,
            refetchOnWindowFocus: ({ state }) => !isAccessDenied(state.error),
            refetchIntervalInBackground: true,
            refetchInterval: ({ state }) =>
                !paused &&
                !isAccessDenied(state.error) &&
                (state.data?.refreshSeconds || LIVE_REFRESH_SECONDS) * 1000,
        }),
};
