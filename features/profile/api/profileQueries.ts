import {
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { profileApi } from "@/features/profile/api/profileApi";
import type { MyProfile } from "@/features/profile/types";

/** Query keys for the admin's own account, rooted at `["profile"]`. */
export const profileKeys = {
    all: ["profile"] as const,
    me: () => [...profileKeys.all, "me"] as const,
    logins: () => [...profileKeys.all, "logins"] as const,
};

export const profileQueries = {
    me: () =>
        queryOptions({
            queryKey: profileKeys.me(),
            queryFn: ({ signal }) => profileApi.get(signal),
        }),
    /** Never fresh: a login can start or end on another device at any time. */
    logins: () =>
        queryOptions({
            queryKey: profileKeys.logins(),
            queryFn: ({ signal }) => profileApi.logins(signal),
            staleTime: 0,
        }),
};

/**
 * What the server has now, for when an answer was lost or unclear. Null when
 * that read fails too, so the caller knows nothing either way.
 */
export async function readProfile(
    queryClient: QueryClient,
): Promise<MyProfile | null> {
    // A read that began before the change would answer with the old values.
    await queryClient.cancelQueries({ queryKey: profileKeys.me() });
    return queryClient
        .fetchQuery({ ...profileQueries.me(), staleTime: 0 })
        .catch(() => null);
}

/** The cache entry a change began with; signing out removes it. */
const entryOf = (queryClient: QueryClient) =>
    queryClient.getQueryCache().find({ queryKey: profileKeys.me() });

/**
 * The server's answer replaces the cache, over any read still running. Not
 * after a sign out meanwhile: the cache may belong to another admin by then.
 */
async function store(
    queryClient: QueryClient,
    profile: MyProfile,
    startedWith: ReturnType<typeof entryOf>,
) {
    if (!startedWith || entryOf(queryClient) !== startedWith) return;
    await queryClient.cancelQueries({ queryKey: profileKeys.me() });
    queryClient.setQueryData(profileKeys.me(), profile);
}

/** The screen says what happened itself, so none of these toast. */
const meta = { toast: false } as const;

export const profileMutations = {
    uploadPhoto: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: profileApi.uploadPhoto,
            meta,
            onMutate: () => entryOf(queryClient),
            onSuccess: (profile, _input, startedWith) =>
                store(queryClient, profile, startedWith),
        }),
    changePassword: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: profileApi.changePassword,
            meta,
            // The other devices have just been signed out.
            onSuccess: () => {
                void queryClient.invalidateQueries({
                    queryKey: profileKeys.logins(),
                });
            },
        }),
    requestMfaChange: () =>
        mutationOptions({ mutationFn: profileApi.requestMfaChange, meta }),
    verifyMfaChange: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: profileApi.verifyMfaChange,
            meta,
            onMutate: () => entryOf(queryClient),
            onSuccess: (profile, _input, startedWith) =>
                store(queryClient, profile, startedWith),
        }),
};
