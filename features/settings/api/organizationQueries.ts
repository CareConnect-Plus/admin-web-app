import { queryOptions } from "@tanstack/react-query";

import { organizationApi } from "@/features/settings/api/organizationApi";
import { isAccessDenied } from "@/lib/api/errors";

/** Query keys for the admin's own organisation, rooted at `["organization"]`. */
export const organizationKeys = {
    all: ["organization"] as const,
    mine: () => [...organizationKeys.all, "mine"] as const,
};

export const organizationQueries = {
    /**
     * Once access is refused, nothing reads again by itself and nothing is kept
     * after leaving the page. A later failure of another kind would otherwise
     * bring the old details back (AC-13).
     */
    mine: () =>
        queryOptions({
            queryKey: organizationKeys.mine(),
            queryFn: ({ signal }) => organizationApi.get(signal),
            gcTime: 0,
            refetchOnWindowFocus: ({ state }) => !isAccessDenied(state.error),
            refetchOnReconnect: ({ state }) => !isAccessDenied(state.error),
        }),
};
