import {
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import {
    reportsApi,
    type CarerRatingParams,
    type CareRowParams,
    type RatedVisitParams,
} from "@/features/reports/api/reportsApi";
import type { DateWindow } from "@/features/reports/lib/period";
import type { CareReport } from "@/features/reports/types";
import { isAccessDenied } from "@/lib/api/errors";

/** Query keys for Reports, rooted at `["reports"]`. */
export const reportsKeys = {
    all: ["reports"] as const,
    satisfaction: (window: DateWindow) =>
        [...reportsKeys.all, "satisfaction", window] as const,
    /** A list's key ends in its filters, then its page. */
    carerRatings: ({ page, ...filters }: CarerRatingParams) =>
        [...reportsKeys.all, "carer-ratings", filters, page] as const,
    ratedVisits: ({ page, ...filters }: RatedVisitParams) =>
        [...reportsKeys.all, "rated-visits", filters, page] as const,
    careSummary: (report: CareReport, window: DateWindow) =>
        [...reportsKeys.all, "care-summary", report, window] as const,
    careRows: (report: CareReport, { page, ...filters }: CareRowParams) =>
        [...reportsKeys.all, "care-rows", report, filters, page] as const,
};

/** Never fresh: opening a report always asks again. There is no timer. */
const LIVE = { staleTime: 0 } as const;

/**
 * Keeps the last page on screen while the next one loads, but only within the
 * same filters: one period's rows never show under another's name.
 */
const sameList =
    (key: readonly unknown[]) =>
    <Data>(
        previous: Data | undefined,
        query: { queryKey: readonly unknown[] } | undefined,
    ) =>
        query &&
        JSON.stringify(query.queryKey.slice(0, -1)) ===
            JSON.stringify(key.slice(0, -1))
            ? previous
            : undefined;

/**
 * Runs a read, and on a refusal forgets the reports kept from earlier choices.
 * Otherwise, changing back to one would show its patient details again while
 * the server is asked (spec 0014 AC-13).
 */
const reading =
    <Data>(read: (signal: AbortSignal) => Promise<Data>) =>
    async ({
        client,
        signal,
    }: {
        client: QueryClient;
        signal: AbortSignal;
    }) => {
        try {
            return await read(signal);
        } catch (error) {
            if (isAccessDenied(error)) {
                const kept = {
                    queryKey: reportsKeys.all,
                    type: "inactive",
                } as const;
                // A list can still hold its last page, so empty it first.
                client
                    .getQueryCache()
                    .findAll(kept)
                    .forEach(query => query.reset());
                client.removeQueries(kept);
            }
            throw error;
        }
    };

export const reportsQueries = {
    satisfaction: (window: DateWindow) =>
        queryOptions({
            queryKey: reportsKeys.satisfaction(window),
            queryFn: reading(signal => reportsApi.satisfaction(window, signal)),
            ...LIVE,
        }),
    carerRatings: (params: CarerRatingParams) =>
        queryOptions({
            queryKey: reportsKeys.carerRatings(params),
            queryFn: reading(signal => reportsApi.carerRatings(params, signal)),
            placeholderData: sameList(reportsKeys.carerRatings(params)),
            ...LIVE,
        }),
    ratedVisits: (params: RatedVisitParams) =>
        queryOptions({
            queryKey: reportsKeys.ratedVisits(params),
            queryFn: reading(signal => reportsApi.ratedVisits(params, signal)),
            placeholderData: sameList(reportsKeys.ratedVisits(params)),
            ...LIVE,
        }),
    careSummary: <R extends CareReport>(report: R, window: DateWindow) =>
        queryOptions({
            queryKey: reportsKeys.careSummary(report, window),
            queryFn: reading(signal =>
                reportsApi.careSummary(report, window, signal),
            ),
            ...LIVE,
        }),
    careRows: <R extends CareReport>(report: R, params: CareRowParams) =>
        queryOptions({
            queryKey: reportsKeys.careRows(report, params),
            queryFn: reading(signal =>
                reportsApi.careRows(report, params, signal),
            ),
            placeholderData: sameList(reportsKeys.careRows(report, params)),
            ...LIVE,
        }),
};

export const reportsMutations = {
    exportCare: () =>
        mutationOptions({
            mutationFn: ({
                report,
                window,
            }: {
                report: CareReport;
                window: DateWindow;
            }) => reportsApi.exportCare(report, window),
            // Sent at once or fails: nothing waits for the connection to return.
            networkMode: "always",
        }),
};
