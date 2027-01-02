import type { Domain, Schema } from "@/lib/api/types";

/*
 * A chat as `/tenant/messages/{id}` sends it. Support tickets read it first
 * (spec 0016); the messages section (spec 0015) still shows stubs.
 */

export type ChatMessage = Domain<
    Schema<"ChatMessage">,
    "senderId" | "senderName" | "body" | "attachmentName" | "sentAt"
>;

/** `messages` is newest first. `conversation` may be missing. */
export type Chat = Domain<
    Schema<"Chat">,
    "conversation",
    { messages: ChatMessage[] }
>;
