import type { Chat } from "@/features/communication/types";
import { apiClient } from "@/lib/api/client";

const MESSAGES = "/api/v1/admin/tenant/messages";

/** How many messages one read brings. */
export const CHAT_PAGE_SIZE = 20;

export const communicationApi = {
    /**
     * The newest messages of a conversation, or the ones sent before `before`.
     * The server marks the conversation as read.
     */
    async chat(
        id: string,
        { before, signal }: { before?: string; signal?: AbortSignal } = {},
    ): Promise<Chat> {
        const { data } = await apiClient.get<Chat>(
            `${MESSAGES}/${encodeURIComponent(id)}`,
            { params: { before, size: CHAT_PAGE_SIZE }, signal },
        );
        return data;
    },
};
