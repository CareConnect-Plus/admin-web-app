import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { messagesKeys } from "@/features/communication/api/communicationQueries";
import {
    supportApi,
    type TicketListParams,
} from "@/features/support/api/supportApi";
import type {
    AssignAgentInput,
    EscalateInput,
    SupportTicketDetail,
} from "@/features/support/types";
import { isAccessDenied } from "@/lib/api/errors";

/** How often an open ticket is read again. */
export const TICKET_REFRESH_MS = 30_000;

/** Query keys for the organisation's tickets, rooted at `["support"]`. */
export const supportKeys = {
    all: ["support"] as const,
    /** The queue and its figures, asked for again after every save. */
    overview: () => [...supportKeys.all, "overview"] as const,
    ticket: (id: string) => [...supportKeys.all, "ticket", id] as const,
};

/*
 * Never fresh: requesters, colleagues and the platform team change tickets all
 * day, so opening a page always asks again.
 */
const LIVE = { staleTime: 0 } as const;

export const supportQueries = {
    /** Keeps the previous page on screen while the next one loads. */
    tickets: (params: TicketListParams) =>
        queryOptions({
            queryKey: [...supportKeys.overview(), "list", params] as const,
            queryFn: ({ signal }) => supportApi.tickets(params, signal),
            placeholderData: keepPreviousData,
            ...LIVE,
        }),
    summary: () =>
        queryOptions({
            queryKey: [...supportKeys.overview(), "summary"] as const,
            queryFn: ({ signal }) => supportApi.summary(signal),
            ...LIVE,
        }),
    /** Read again every 30 seconds in a visible tab, until it is resolved. */
    ticket: (id: string) =>
        queryOptions({
            queryKey: supportKeys.ticket(id),
            queryFn: ({ signal }) => supportApi.ticket(id, signal),
            ...LIVE,
            refetchInterval: ({ state: { data, error } }) =>
                data !== undefined &&
                data.ticket.status !== "RESOLVED" &&
                !isAccessDenied(error) &&
                TICKET_REFRESH_MS,
        }),
};

/**
 * Shows a ticket at once, whether we saved it or just read it, and asks for the
 * queue again. A read already on its way is dropped: its answer may be older.
 */
export async function showTicket(
    queryClient: QueryClient,
    id: string,
    ticket: SupportTicketDetail,
) {
    const queryKey = supportKeys.ticket(id);
    await queryClient.cancelQueries({ queryKey });
    queryClient.setQueryData(queryKey, ticket);
    void queryClient.invalidateQueries({ queryKey: supportKeys.overview() });
    // React Query tells the page in a timer of its own. Waiting for one more lets
    // the page draw its new buttons first, so a closing dialog never gives focus
    // to a button that is about to disappear.
    await new Promise(resolve => setTimeout(resolve));
}

/**
 * After a message, or a save whose answer never came, only reading again tells.
 * The ticket's conversation counts too, so nobody sends a message twice.
 */
export function askAgain(
    queryClient: QueryClient,
    conversationId: string | null,
) {
    void queryClient.invalidateQueries({ queryKey: supportKeys.all });
    if (conversationId)
        void queryClient.invalidateQueries({
            queryKey: messagesKeys.chat(conversationId),
        });
}

/*
 * None toasts by itself: they are sent through `lib/saving.ts`. Each one is
 * sent at once or fails, and never waits for the connection to come back.
 */
const SEND_ONCE = { meta: { toast: false }, networkMode: "always" } as const;

export const supportMutations = {
    start: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: () => supportApi.start(id),
            ...SEND_ONCE,
            onSuccess: saved => showTicket(queryClient, id, saved),
        }),
    assign: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: AssignAgentInput) =>
                supportApi.assign(id, input),
            ...SEND_ONCE,
            onSuccess: saved => showTicket(queryClient, id, saved),
        }),
    escalate: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: EscalateInput) =>
                supportApi.escalate(id, input),
            ...SEND_ONCE,
            onSuccess: saved => showTicket(queryClient, id, saved),
        }),
    resolve: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (note: string) => supportApi.resolve(id, note),
            ...SEND_ONCE,
            onSuccess: saved => showTicket(queryClient, id, saved),
        }),
    /**
     * The answer is a chat page of unknown size, so the ticket and the
     * conversation are both read again in its place.
     */
    message: (
        queryClient: QueryClient,
        id: string,
        conversationId: string | null,
    ) =>
        mutationOptions({
            mutationFn: (text: string) => supportApi.message(id, text),
            ...SEND_ONCE,
            onSuccess: () => askAgain(queryClient, conversationId),
        }),
};
