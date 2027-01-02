import {
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { systemParametersApi } from "@/features/settings/api/systemParametersApi";
import type { SystemParametersInput } from "@/features/settings/types";
import { isAccessDenied } from "@/lib/api/errors";

/** Query keys for System Parameters, rooted at `["systemParameters"]`. */
export const systemParametersKeys = {
    all: ["systemParameters"] as const,
    view: () => [...systemParametersKeys.all, "view"] as const,
};

export const systemParametersQueries = {
    /**
     * Once access is refused, nothing reads again by itself. Nothing is kept
     * after leaving, so the form always opens on values just read.
     */
    view: () =>
        queryOptions({
            queryKey: systemParametersKeys.view(),
            queryFn: ({ signal }) => systemParametersApi.get(signal),
            gcTime: 0,
            refetchOnWindowFocus: ({ state }) => !isAccessDenied(state.error),
            refetchOnReconnect: ({ state }) => !isAccessDenied(state.error),
        }),
};

export const refreshSystemParameters = (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: systemParametersKeys.view() });

export const systemParametersMutations = {
    /** Sent through `lib/saving.ts`, which tells what went wrong. */
    save: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (input: SystemParametersInput) =>
                systemParametersApi.save(input),
            meta: { toast: false },
            onSuccess: async view => {
                const { queryKey } = systemParametersQueries.view();
                // A read that began before the save would bring the old ones back.
                await queryClient.cancelQueries({ queryKey });
                queryClient.setQueryData(queryKey, view);
            },
        }),
};
