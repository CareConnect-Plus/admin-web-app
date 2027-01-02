import {
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { metricsApi } from "@/features/metrics/api/metricsApi";
import type { DateWindow } from "@/features/reports/lib/period";
import { isAccessDenied } from "@/lib/api/errors";

const REFRESH_MS = 5 * 60_000;

/** Query keys for Operational Metrics, rooted at `["metrics"]`. */
export const metricsKeys = {
    all: ["metrics"] as const,
    report: ({ from, to }: DateWindow) =>
        [...metricsKeys.all, "report", { from, to }] as const,
};

export const metricsQueries = {
    /** Every 5 minutes while the tab is visible, until access is refused. */
    report: (window: DateWindow) =>
        queryOptions({
            queryKey: metricsKeys.report(window),
            queryFn: ({ signal }) => metricsApi.report(window, signal),
            staleTime: 0,
            // Nothing is kept for a range no longer on screen, so no old
            // figures can come back after access is removed (AC-13).
            gcTime: 0,
            // Being offline is a failure to show, not a silent wait.
            networkMode: "always",
            refetchOnWindowFocus: ({ state }) => !isAccessDenied(state.error),
            refetchInterval: ({ state }) =>
                !isAccessDenied(state.error) && REFRESH_MS,
        }),
};

export const metricsMutations = {
    /** A failure shows the usual toast. */
    exportReport: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (window: DateWindow) => metricsApi.exportReport(window),
            networkMode: "always",
            onError: error => {
                // Reading again shows whether the page is refused too.
                if (isAccessDenied(error))
                    void queryClient.invalidateQueries({
                        queryKey: metricsKeys.all,
                    });
            },
        }),
};
