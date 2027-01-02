import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import {
    escalationsApi,
    type EscalatedListParams,
} from "@/features/escalations/api/escalationsApi";
import type {
    AssignEngineerInput,
    EscalatedTicketDetail,
} from "@/features/escalations/types";

/** Query keys for the platform team's tickets, rooted at `["escalations"]`. */
export const escalationsKeys = {
    all: ["escalations"] as const,
    /** The queue and its figures, asked for again after every save. */
    overview: () => [...escalationsKeys.all, "overview"] as const,
    ticket: (id: string) => [...escalationsKeys.all, "ticket", id] as const,
};

/** Never fresh: organisations and colleagues change these tickets all day. */
const LIVE = { staleTime: 0 } as const;

export const escalationsQueries = {
    /** Keeps the previous page on screen while the next one loads. */
    tickets: (params: EscalatedListParams) =>
        queryOptions({
            queryKey: [...escalationsKeys.overview(), "list", params] as const,
            queryFn: ({ signal }) => escalationsApi.tickets(params, signal),
            placeholderData: keepPreviousData,
            ...LIVE,
        }),
    summary: () =>
        queryOptions({
            queryKey: [...escalationsKeys.overview(), "summary"] as const,
            queryFn: ({ signal }) => escalationsApi.summary(signal),
            ...LIVE,
        }),
    ticket: (id: string) =>
        queryOptions({
            queryKey: escalationsKeys.ticket(id),
            queryFn: ({ signal }) => escalationsApi.ticket(id, signal),
            ...LIVE,
        }),
};

/**
 * Shows a ticket at once, whether we saved it or just read it, and asks for the
 * queue again. A read already on its way is dropped: its answer may be older.
 */
export async function showEscalatedTicket(
    queryClient: QueryClient,
    id: string,
    ticket: EscalatedTicketDetail,
) {
    const queryKey = escalationsKeys.ticket(id);
    await queryClient.cancelQueries({ queryKey });
    queryClient.setQueryData(queryKey, ticket);
    void queryClient.invalidateQueries({
        queryKey: escalationsKeys.overview(),
    });
    // React Query tells the page in a timer of its own. Waiting for one more lets
    // the page draw its new buttons first, so a closing dialog never gives focus
    // to a button that is about to disappear.
    await new Promise(resolve => setTimeout(resolve));
}

/** After a save whose answer never came, only reading again tells. */
export const askAgain = (queryClient: QueryClient) =>
    void queryClient.invalidateQueries({ queryKey: escalationsKeys.all });

/*
 * None toasts by itself: they are sent through `lib/saving.ts`. Each one is
 * sent at once or fails, and never waits for the connection to come back.
 */
const SEND_ONCE = { meta: { toast: false }, networkMode: "always" } as const;

export const escalationsMutations = {
    start: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: () => escalationsApi.start(id),
            ...SEND_ONCE,
            onSuccess: saved => showEscalatedTicket(queryClient, id, saved),
        }),
    assign: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: AssignEngineerInput) =>
                escalationsApi.assign(id, input),
            ...SEND_ONCE,
            onSuccess: saved => showEscalatedTicket(queryClient, id, saved),
        }),
    resolve: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (note: string) => escalationsApi.resolve(id, note),
            ...SEND_ONCE,
            onSuccess: saved => showEscalatedTicket(queryClient, id, saved),
        }),
};
