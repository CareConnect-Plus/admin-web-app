import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import {
    renewalsApi,
    type RenewalListParams,
} from "@/features/renewals/api/renewalsApi";

/** Query keys for Subscription Renewals, rooted at `["renewals"]`. */
export const renewalsKeys = {
    all: ["renewals"] as const,
    summary: () => [...renewalsKeys.all, "summary"] as const,
    list: (params: RenewalListParams) =>
        [...renewalsKeys.all, "list", params] as const,
};

/*
 * Never fresh: payments, extensions and suspensions are made on the tenant's
 * own page, so coming back here asks again instead of showing old statuses.
 */
export const renewalsQueries = {
    summary: () =>
        queryOptions({
            queryKey: renewalsKeys.summary(),
            queryFn: ({ signal }) => renewalsApi.summary(signal),
            staleTime: 0,
        }),
    /** Keeps the previous page on screen while the next one loads. */
    list: (params: RenewalListParams) =>
        queryOptions({
            queryKey: renewalsKeys.list(params),
            queryFn: ({ signal }) => renewalsApi.list(params, signal),
            placeholderData: keepPreviousData,
            staleTime: 0,
        }),
};
