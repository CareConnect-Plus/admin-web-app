import {
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { monitoringApi } from "@/features/monitoring/api/monitoringApi";
import type {
    HealthReport,
    MonitoringThresholdsInput,
} from "@/features/monitoring/types";
import { isAccessDenied, isRetryable } from "@/lib/api/errors";

const REFRESH_MS = 60_000;
const RETRY_AFTER_MS = 1000;

/** Query keys for Platform Health, rooted at `["monitoring"]`. */
export const monitoringKeys = {
    all: ["monitoring"] as const,
    health: () => [...monitoringKeys.all, "health"] as const,
};

/**
 * One read, tried once more when that could help. React Query's own retry waits
 * for the tab to be visible, which would hold up every later refresh.
 */
async function readHealth(signal: AbortSignal): Promise<HealthReport> {
    try {
        return await monitoringApi.health(signal);
    } catch (error) {
        if (!isRetryable(error) || signal.aborted) throw error;
        await new Promise(resolve => setTimeout(resolve, RETRY_AFTER_MS));
        if (signal.aborted) throw error;
        return monitoringApi.health(signal);
    }
}

export const monitoringQueries = {
    /** Every minute while the tab is visible, until access is refused. */
    health: () =>
        queryOptions({
            queryKey: monitoringKeys.health(),
            queryFn: ({ signal }) => readHealth(signal),
            staleTime: 0,
            // Nothing is kept after leaving: old figures never show (AC-12).
            gcTime: 0,
            retry: false,
            // Being offline is a failure to show, not a silent wait.
            networkMode: "always",
            refetchOnWindowFocus: ({ state }) => !isAccessDenied(state.error),
            refetchInterval: ({ state }) =>
                !isAccessDenied(state.error) && REFRESH_MS,
        }),
};

export const refreshHealth = (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: monitoringKeys.health() });

export const monitoringMutations = {
    /**
     * Puts the saved limits into the report on screen, so the page is judged by
     * them at once. Sent through `lib/saving.ts`, which tells what went wrong.
     */
    saveThresholds: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (input: MonitoringThresholdsInput) =>
                monitoringApi.saveThresholds(input),
            meta: { toast: false },
            onSuccess: async thresholds => {
                const { queryKey } = monitoringQueries.health();
                // A read that began before the save would bring the old ones back.
                await queryClient.cancelQueries({ queryKey });
                queryClient.setQueryData(
                    queryKey,
                    report =>
                        report && { ...report, configured: true, thresholds },
                    // The figures are as old as they were.
                    {
                        updatedAt:
                            queryClient.getQueryState(queryKey)?.dataUpdatedAt,
                    },
                );
                void refreshHealth(queryClient);
            },
        }),
};
