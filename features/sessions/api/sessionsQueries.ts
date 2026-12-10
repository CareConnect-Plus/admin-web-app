import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import {
    sessionsApi,
    type SessionListParams,
} from "@/features/sessions/api/sessionsApi";
import type { SessionDetail } from "@/features/sessions/types";
import type { Portal } from "@/lib/api/types";

/** The list, the summary and an active session's details refresh this often (AC-9). */
export const SESSIONS_REFETCH_MS = 30_000;

/**
 * Query keys for the sessions area, rooted at `["sessions", portal]`, so a
 * cache never crosses portals (spec 0008 key invariants).
 */
export const sessionsKeys = {
    all: (portal: Portal) => ["sessions", portal] as const,
    lists: (portal: Portal) => [...sessionsKeys.all(portal), "list"] as const,
    list: (portal: Portal, params: SessionListParams) =>
        [...sessionsKeys.lists(portal), params] as const,
    summary: (portal: Portal) =>
        [...sessionsKeys.all(portal), "summary"] as const,
    detail: (portal: Portal, sessionId: string) =>
        [...sessionsKeys.all(portal), "detail", sessionId] as const,
};

/** Polls while the tab is visible; coming back refetches once (AC-9). */
const polling = {
    staleTime: SESSIONS_REFETCH_MS,
    refetchInterval: SESSIONS_REFETCH_MS,
    refetchIntervalInBackground: false,
} as const;

export const sessionsQueries = {
    /** Keeps the previous page on screen while the next one loads (AC-8). */
    list: (portal: Portal, params: SessionListParams) =>
        queryOptions({
            queryKey: sessionsKeys.list(portal, params),
            queryFn: ({ signal }) => sessionsApi.list(params, signal),
            placeholderData: keepPreviousData,
            ...polling,
        }),

    summary: (portal: Portal) =>
        queryOptions({
            queryKey: sessionsKeys.summary(portal),
            queryFn: ({ signal }) => sessionsApi.summary(signal),
            ...polling,
        }),

    /** Polls only while the session is active; an ended one never changes. */
    detail: (portal: Portal, sessionId: string) =>
        queryOptions({
            queryKey: sessionsKeys.detail(portal, sessionId),
            queryFn: ({ signal }) => sessionsApi.detail(sessionId, signal),
            staleTime: SESSIONS_REFETCH_MS,
            refetchIntervalInBackground: false,
            refetchInterval: query =>
                query.state.data?.status === "ACTIVE"
                    ? SESSIONS_REFETCH_MS
                    : false,
        }),
};

/**
 * After a write: the server's session replaces the details cache, and the
 * list and summary refetch. The UI never computes the new state itself.
 */
function settle(
    queryClient: QueryClient,
    portal: Portal,
    session: SessionDetail,
) {
    queryClient.setQueryData(
        sessionsKeys.detail(portal, session.sessionId),
        session,
    );
    return Promise.all([
        queryClient.invalidateQueries({ queryKey: sessionsKeys.lists(portal) }),
        queryClient.invalidateQueries({
            queryKey: sessionsKeys.summary(portal),
        }),
    ]);
}

/** Stops a polled refetch from landing after, and over, a write's result. */
function cancelDetail(
    queryClient: QueryClient,
    portal: Portal,
    sessionId: string,
) {
    return queryClient.cancelQueries({
        queryKey: sessionsKeys.detail(portal, sessionId),
    });
}

export const sessionsMutations = {
    /** The screen shows its own toasts for every outcome (AC-12, AC-17). */
    terminate: (queryClient: QueryClient, portal: Portal) =>
        mutationOptions({
            mutationFn: async (sessionId: string) => {
                await cancelDetail(queryClient, portal, sessionId);
                return sessionsApi.terminate(sessionId);
            },
            meta: { toast: false },
            onSuccess: ({ session }) => settle(queryClient, portal, session),
        }),

    /** The form maps its own errors (AC-14, AC-17). */
    timeout: (queryClient: QueryClient, portal: Portal) =>
        mutationOptions({
            mutationFn: async ({
                sessionId,
                minutes,
            }: {
                sessionId: string;
                minutes: number | null;
            }) => {
                await cancelDetail(queryClient, portal, sessionId);
                return sessionsApi.timeout(sessionId, minutes);
            },
            meta: { toast: false },
            onSuccess: session => settle(queryClient, portal, session),
        }),
};
