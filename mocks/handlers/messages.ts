import type { Chat } from "@/features/communication/types";
import type { Caller } from "@/mocks/caller";
import type { MockMessage } from "@/mocks/fixtures/messages";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { getMockStore } from "@/mocks/store";
import { notFound, tenantGroup } from "@/mocks/tenantGroup";

/*
 * The mock `messages` group: one conversation, for the support ticket it
 * belongs to (spec 0016). Every line here fakes a backend rule (`STUB:`).
 */

/** One page of a conversation, newest first, as this admin sees it. */
export function chatPage(
    messages: readonly MockMessage[],
    query: URLSearchParams,
    caller: Caller,
): Chat {
    const me = stubAdminUser(caller.email).id;
    const before = query.get("before");
    const size = Number(query.get("size")) || 20;
    const older = messages.filter(
        ({ sentAt }) => !before || (sentAt !== null && sentAt < before),
    );
    return {
        conversation: null,
        messages: older.slice(0, size).map(message => ({
            ...message,
            mine: message.senderId === me,
            read: true,
        })),
        hasMore: older.length > size,
    };
}

// ASSUMED: whoever may read support tickets may read their conversations.
const on = tenantGroup("/api/v1/admin/tenant/messages", [
    "SUPPORT",
    "COMMUNICATION",
]);

export const messagesHandlers = [
    on("get", "/:id", ({ id, query, caller }) => {
        const chat = getMockStore().chats[id];
        return chat ? chatPage(chat, query, caller) : notFound();
    }),
];
