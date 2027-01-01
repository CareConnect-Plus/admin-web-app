import { queryOptions } from "@tanstack/react-query";

import { plansApi } from "@/features/plans/api/plansApi";

/** Query keys for plans, rooted at `["plans"]`. */
export const plansKeys = {
    all: ["plans"] as const,
    list: () => [...plansKeys.all, "list"] as const,
};

export const plansQueries = {
    list: () =>
        queryOptions({
            queryKey: plansKeys.list(),
            queryFn: ({ signal }) => plansApi.list(signal),
        }),
};
