import { queryOptions } from "@tanstack/react-query";

import { authApi } from "@/features/auth/api/authApi";

/** Query keys for the auth area, rooted at `["auth"]` (spec 0006 AC-13). */
export const authKeys = {
    all: ["auth"] as const,
    me: () => [...authKeys.all, "me"] as const,
};

export const authQueries = {
    me: () =>
        queryOptions({
            queryKey: authKeys.me(),
            queryFn: ({ signal }) => authApi.me(signal),
        }),
};
