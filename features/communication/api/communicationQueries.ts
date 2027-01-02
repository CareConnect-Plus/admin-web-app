import {
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { communicationApi } from "@/features/communication/api/communicationApi";
import type { ChatMessage } from "@/features/communication/types";
import { isAccessDenied } from "@/lib/api/errors";

/** How often an open conversation asks for new messages. */
export const CHAT_REFRESH_MS = 30_000;

/** Query keys for conversations, rooted at `["messages"]`. */
export const messagesKeys = {
    all: ["messages"] as const,
    chat: (id: string) => [...messagesKeys.all, id] as const,
};

/** Every message loaded so far, newest first, with no gap between them. */
export type LoadedChat = {
    messages: ChatMessage[];
    /** The server has older ones than these. */
    hasMore: boolean;
};

/** Newer messages in front of older ones. One that is in both shows once. */
function join(newer: ChatMessage[], older: ChatMessage[]) {
    const ids = new Set(newer.map(({ id }) => id));
    return [...newer, ...older.filter(({ id }) => !ids.has(id))];
}

/** What to send as `before` for the next older ones, or null for none. */
export const olderThan = ({ messages, hasMore }: LoadedChat) =>
    (hasMore && messages.at(-1)?.sentAt) || null;

/**
 * Reads the newest messages, then further back until they meet the ones already
 * loaded, so a long time away never leaves a gap.
 */
async function readNewest(
    id: string,
    loaded: () => LoadedChat | undefined,
    signal: AbortSignal,
): Promise<LoadedChat> {
    const known = new Set(loaded()?.messages.map(message => message.id));
    const first = await communicationApi.chat(id, { signal });
    let fresh: LoadedChat = {
        messages: first.messages,
        hasMore: first.hasMore,
    };
    while (known.size && !fresh.messages.some(m => known.has(m.id))) {
        const before = olderThan(fresh);
        if (!before) break;
        const page = await communicationApi.chat(id, { before, signal });
        const messages = join(fresh.messages, page.messages);
        // Nothing new: asking again would never end.
        if (messages.length === fresh.messages.length) break;
        fresh = { messages, hasMore: page.hasMore };
    }
    // Read now, as older messages may have arrived in the meantime.
    const before = loaded();
    if (!before?.messages.length) return fresh;
    return {
        messages: join(fresh.messages, before.messages),
        hasMore: fresh.hasMore && before.hasMore,
    };
}

export const messagesQueries = {
    /**
     * A conversation, read again every 30 seconds while `live` and the tab is
     * visible. A refusal ends every later read. A first read that failed waits
     * for "Try again".
     */
    chat: (id: string, { live }: { live: boolean }) =>
        queryOptions({
            queryKey: messagesKeys.chat(id),
            queryFn: ({ client, queryKey, signal }) =>
                readNewest(
                    id,
                    () => client.getQueryData<LoadedChat>(queryKey),
                    signal,
                ),
            staleTime: 0,
            enabled: ({ state }) => !isAccessDenied(state.error),
            refetchInterval: ({ state }) =>
                live && state.data !== undefined && CHAT_REFRESH_MS,
        }),
};

export const messagesMutations = {
    /** Loads the messages before the oldest one, and answers with them all. */
    showOlder: (queryClient: QueryClient, id: string) => {
        const queryKey = messagesKeys.chat(id);
        return mutationOptions({
            mutationFn: async (before: string) => {
                const page = await communicationApi.chat(id, { before });
                return queryClient.setQueryData<LoadedChat>(
                    queryKey,
                    loaded => ({
                        messages: join(loaded?.messages ?? [], page.messages),
                        hasMore: page.hasMore,
                    }),
                );
            },
            // Refused: reading the conversation again shows that in its card.
            onError: error => {
                if (isAccessDenied(error))
                    void queryClient.invalidateQueries({ queryKey });
            },
        });
    },
};
