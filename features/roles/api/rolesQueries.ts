import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { rolesApi, type RoleListParams } from "@/features/roles/api/rolesApi";
import type { RoleDetail, RoleInput, RoleStatus } from "@/features/roles/types";

/** Query keys for the roles area, rooted at `["roles"]` (spec 0006 AC-13). */
export const rolesKeys = {
    all: ["roles"] as const,
    lists: () => [...rolesKeys.all, "list"] as const,
    list: (params: RoleListParams) => [...rolesKeys.lists(), params] as const,
    summary: () => [...rolesKeys.all, "summary"] as const,
    modules: () => [...rolesKeys.all, "modules"] as const,
    detail: (id: string) => [...rolesKeys.all, "detail", id] as const,
    users: (id: string) => [...rolesKeys.all, "users", id] as const,
};

export const rolesQueries = {
    /** Keeps the previous page on screen while the next one loads (AC-2). */
    list: (params: RoleListParams = {}) =>
        queryOptions({
            queryKey: rolesKeys.list(params),
            queryFn: ({ signal }) => rolesApi.list(params, signal),
            placeholderData: keepPreviousData,
        }),

    summary: () =>
        queryOptions({
            queryKey: rolesKeys.summary(),
            queryFn: ({ signal }) => rolesApi.summary(signal),
        }),

    /** The module list does not change within a session (spec 0007). */
    modules: () =>
        queryOptions({
            queryKey: rolesKeys.modules(),
            queryFn: ({ signal }) => rolesApi.modules(signal),
            staleTime: Infinity,
        }),

    detail: (id: string) =>
        queryOptions({
            queryKey: rolesKeys.detail(id),
            queryFn: ({ signal }) => rolesApi.detail(id, signal),
        }),

    users: (id: string) =>
        queryOptions({
            queryKey: rolesKeys.users(id),
            queryFn: ({ signal }) => rolesApi.users(id, signal),
        }),
};

export const rolesMutations = {
    /**
     * Creates a role, then invalidates every roles query. The role form maps
     * its own errors to fields and titled toasts (spec 0007 AC-8, AC-18), so
     * the app wide mutation toast stays off.
     */
    create: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (input: RoleInput) => rolesApi.create(input),
            meta: { toast: false },
            onSuccess: () =>
                queryClient.invalidateQueries({ queryKey: rolesKeys.all }),
        }),

    /**
     * Saves an edit, writes the returned role into `detail(id)`, then
     * invalidates every roles query. Errors are the form's to show.
     */
    update: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: ({ id, input }: { id: string; input: RoleInput }) =>
                rolesApi.update(id, input),
            meta: { toast: false },
            onSuccess: (role: RoleDetail) => {
                queryClient.setQueryData(rolesKeys.detail(role.id), role);
                return queryClient.invalidateQueries({
                    queryKey: rolesKeys.all,
                });
            },
        }),

    /**
     * Turns a role on or off, writes the returned role into `detail(id)`,
     * then invalidates every roles query. The switch shows its own errors.
     */
    updateStatus: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: ({ id, status }: { id: string; status: RoleStatus }) =>
                rolesApi.updateStatus(id, status),
            meta: { toast: false },
            onSuccess: (role: RoleDetail) => {
                queryClient.setQueryData(rolesKeys.detail(role.id), role);
                return queryClient.invalidateQueries({
                    queryKey: rolesKeys.all,
                });
            },
        }),

    /**
     * Deletes a role. Removes its `detail` and `users` queries first, so
     * nothing refetches a role that is gone (AC-14), then invalidates the rest.
     */
    remove: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (id: string) => rolesApi.remove(id),
            meta: { toast: false },
            onSuccess: (_data, id) => {
                queryClient.removeQueries({ queryKey: rolesKeys.detail(id) });
                queryClient.removeQueries({ queryKey: rolesKeys.users(id) });
                return queryClient.invalidateQueries({
                    queryKey: rolesKeys.all,
                });
            },
        }),
};
