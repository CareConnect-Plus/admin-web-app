import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import {
    adminsApi,
    type AdminListParams,
} from "@/features/admins/api/adminsApi";
import type {
    AdminEditInput,
    AdminStatusInput,
    PlatformAdminDetail,
    PlatformInviteInput,
} from "@/features/admins/types";
import { rolesKeys } from "@/features/roles/api/rolesQueries";
import { sessionsKeys } from "@/features/sessions/api/sessionsQueries";

/** Query keys for platform admins, rooted at `["admins"]`. */
export const adminsKeys = {
    all: ["admins"] as const,
    active: () => [...adminsKeys.all, "active"] as const,
    everyone: () => [...adminsKeys.all, "everyone"] as const,
    summary: () => [...adminsKeys.all, "summary"] as const,
    list: (params: AdminListParams) =>
        [...adminsKeys.all, "list", params] as const,
    detail: (id: string) => [...adminsKeys.all, "detail", id] as const,
};

/** Never fresh: opening a page always asks again. There is no timer. */
const LIVE = { staleTime: 0 } as const;

export const adminsQueries = {
    active: () =>
        queryOptions({
            queryKey: adminsKeys.active(),
            queryFn: ({ signal }) => adminsApi.everyone("ACTIVE", signal),
        }),
    /** Whatever their status, for the audit log's actors (spec 0020). */
    everyone: () =>
        queryOptions({
            queryKey: adminsKeys.everyone(),
            queryFn: ({ signal }) => adminsApi.everyone("ALL", signal),
            networkMode: "always",
            ...LIVE,
        }),
    summary: () =>
        queryOptions({
            queryKey: adminsKeys.summary(),
            queryFn: ({ signal }) => adminsApi.summary(signal),
            ...LIVE,
        }),
    /** Keeps the previous page on screen while the next one loads. */
    list: (params: AdminListParams) =>
        queryOptions({
            queryKey: adminsKeys.list(params),
            queryFn: ({ signal }) => adminsApi.list(params, signal),
            placeholderData: keepPreviousData,
            ...LIVE,
        }),
    detail: (id: string) =>
        queryOptions({
            queryKey: adminsKeys.detail(id),
            queryFn: ({ signal }) => adminsApi.detail(id, signal),
            ...LIVE,
        }),
};

/**
 * Asks again for everything a save may have changed: the admins, the roles
 * that count them, and the sessions a suspension ends. `but` is the admin the
 * save itself answered with.
 */
export function askAgain(queryClient: QueryClient, but?: string) {
    void queryClient.invalidateQueries({
        queryKey: adminsKeys.all,
        predicate: ({ queryKey }) =>
            !(but && queryKey[1] === "detail" && queryKey[2] === but),
    });
    void queryClient.invalidateQueries({ queryKey: rolesKeys.all });
    void queryClient.invalidateQueries({
        queryKey: sessionsKeys.all("PLATFORM"),
    });
}

/**
 * Shows an admin at once, whether we saved them or just read them, and asks
 * for the rest again. A read already on its way is dropped: it may be older.
 */
export async function showAdmin(
    queryClient: QueryClient,
    id: string,
    now: PlatformAdminDetail,
) {
    const queryKey = adminsKeys.detail(id);
    await queryClient.cancelQueries({ queryKey, exact: true });
    queryClient.setQueryData(queryKey, now);
    askAgain(queryClient, id);
}

/*
 * The screens say what went wrong themselves, so no mutation toasts. Each one
 * is sent at once or fails, and never again on its own.
 */
const SEND_ONCE = { meta: { toast: false }, networkMode: "always" } as const;

export const adminsMutations = {
    invite: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (input: PlatformInviteInput) => adminsApi.invite(input),
            ...SEND_ONCE,
            onSuccess: () => askAgain(queryClient),
        }),
    update: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: AdminEditInput) => adminsApi.update(id, input),
            ...SEND_ONCE,
            onSuccess: saved => showAdmin(queryClient, id, saved),
        }),
    setStatus: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: AdminStatusInput) =>
                adminsApi.setStatus(id, input),
            ...SEND_ONCE,
            onSuccess: saved => showAdmin(queryClient, id, saved),
        }),
    cancelScheduled: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: () => adminsApi.cancelScheduled(id),
            ...SEND_ONCE,
            onSuccess: saved => showAdmin(queryClient, id, saved),
        }),
    resendInvitation: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: () => adminsApi.resendInvitation(id),
            ...SEND_ONCE,
            onSuccess: () => askAgain(queryClient),
        }),
    /** The caller leaves the page and then drops the record. */
    cancelInvitation: (id: string) =>
        mutationOptions({
            mutationFn: () => adminsApi.cancelInvitation(id),
            ...SEND_ONCE,
        }),
};
