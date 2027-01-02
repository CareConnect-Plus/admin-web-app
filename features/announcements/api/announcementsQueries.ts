import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import {
    announcementsApi,
    type AnnouncementListParams,
} from "@/features/announcements/api/announcementsApi";
import type {
    Announcement,
    AnnouncementInput,
} from "@/features/announcements/types";

/** Query keys for platform announcements, rooted at `["announcements"]`. */
export const announcementsKeys = {
    all: ["announcements"] as const,
    summary: () => [...announcementsKeys.all, "summary"] as const,
    list: (params: AnnouncementListParams) =>
        [...announcementsKeys.all, "list", params] as const,
    detail: (id: string) => [...announcementsKeys.all, "detail", id] as const,
};

/* Never fresh: a scheduled announcement is sent by itself when its time comes. */
export const announcementsQueries = {
    summary: () =>
        queryOptions({
            queryKey: announcementsKeys.summary(),
            queryFn: ({ signal }) => announcementsApi.summary(signal),
            staleTime: 0,
        }),
    /** Keeps the previous page on screen while the next one loads. */
    list: (params: AnnouncementListParams) =>
        queryOptions({
            queryKey: announcementsKeys.list(params),
            queryFn: ({ signal }) => announcementsApi.list(params, signal),
            placeholderData: keepPreviousData,
            staleTime: 0,
        }),
    detail: (id: string) =>
        queryOptions({
            queryKey: announcementsKeys.detail(id),
            queryFn: ({ signal }) => announcementsApi.detail(id, signal),
            staleTime: 0,
        }),
};

/** Reads the list, the figures and the open announcement again. */
export const refreshAnnouncements = (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: announcementsKeys.all });

/** Shows an announcement the API just sent, also when the refetch then fails. */
export const showAnnouncement = (
    queryClient: QueryClient,
    answer: Announcement,
) => {
    queryClient.setQueryData(announcementsKeys.detail(answer.id), answer);
    return refreshAnnouncements(queryClient);
};

/*
 * Each success returns its refetch, so a dialog closes on fresh data. None
 * toasts by itself: they are sent through `lib/saving.ts`.
 */
export const announcementsMutations = {
    /** Composes a new one, or changes the one with this `id`. */
    save: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: ({
                id,
                input,
            }: {
                id: string | null;
                input: AnnouncementInput;
            }) =>
                id === null
                    ? announcementsApi.create(input)
                    : announcementsApi.update(id, input),
            meta: { toast: false },
            onSuccess: answer => showAnnouncement(queryClient, answer),
        }),
    send: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (id: string) => announcementsApi.send(id),
            meta: { toast: false },
            onSuccess: answer => showAnnouncement(queryClient, answer),
        }),
    cancel: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (id: string) => announcementsApi.cancel(id),
            meta: { toast: false },
            onSuccess: answer => showAnnouncement(queryClient, answer),
        }),
};
