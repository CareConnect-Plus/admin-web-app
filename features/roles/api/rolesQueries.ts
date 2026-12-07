import {
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { rolesApi, type RoleListParams } from "@/features/roles/api/rolesApi";
import type { RoleInput } from "@/features/roles/types";

/** Query keys for the roles area, rooted at `["roles"]` (spec 0006 AC-13). */
export const rolesKeys = {
    all: ["roles"] as const,
    lists: () => [...rolesKeys.all, "list"] as const,
    list: (params: RoleListParams) => [...rolesKeys.lists(), params] as const,
};

export const rolesQueries = {
    list: (params: RoleListParams = {}) =>
        queryOptions({
            queryKey: rolesKeys.list(params),
            queryFn: ({ signal }) => rolesApi.list(params, signal),
        }),
};

export const rolesMutations = {
    /** Creates a role, then invalidates every roles query. */
    create: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (input: RoleInput) => rolesApi.create(input),
            onSuccess: () =>
                queryClient.invalidateQueries({ queryKey: rolesKeys.all }),
        }),
};
