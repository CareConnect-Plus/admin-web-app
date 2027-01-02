"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MicIcon } from "lucide-react";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import { SectionCard } from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
    NOT_RECORDED,
    when,
} from "@/features/clinical/components/ClinicalBits";
import {
    messagesMutations,
    messagesQueries,
    olderThan,
    type LoadedChat,
} from "@/features/communication/api/communicationQueries";
import type { ChatMessage } from "@/features/communication/types";
import { Can } from "@/features/permissions/components/Can";
import { useCan } from "@/features/permissions/hooks/useCan";
import { useKeepPlace } from "@/features/support/hooks/useKeepPlace";
import { useTicketNoteController } from "@/features/support/hooks/useTicketNoteController";
import { isFromRequester } from "@/features/support/ticketLabels";
import type { SupportTicketDetail } from "@/features/support/types";
import { isAccessDenied } from "@/lib/api/errors";
import type { SaveResult } from "@/lib/saving";
import { cn } from "@/lib/utils";

/** ASSUMED: the contract sets no message limit (spec 0016). */
const MESSAGE_MAX = 2000;

/**
 * The conversation with the person who raised the ticket, and the box to reply
 * (spec 0016). Whatever goes wrong with the messages stays in this card.
 */
export function ConversationCard({
    detail: { ticket, conversationId },
    onSend,
}: {
    detail: SupportTicketDetail;
    onSend: (text: string) => Promise<SaveResult>;
}) {
    const open = ticket.status !== "RESOLVED";
    const canReply = useCan("SUPPORT.write") && open;
    /** Your own message was just sent, so the list goes down to it. */
    const followRef = React.useRef(false);

    const send = async (text: string) => {
        const result = await onSend(text);
        if (result === "saved") followRef.current = true;
        return result;
    };

    return (
        <SectionCard title="Conversation">
            {conversationId ? (
                <Conversation
                    key={conversationId}
                    id={conversationId}
                    requesterId={ticket.raisedById}
                    live={open}
                    canReply={canReply}
                    followRef={followRef}
                />
            ) : (
                <NoMessages />
            )}
            {open && (
                <Can permission="SUPPORT.write">
                    <MessageBox onSend={send} />
                </Can>
            )}
        </SectionCard>
    );
}

const NoMessages = () => (
    <p className="text-muted-foreground text-sm">No messages yet</p>
);

type ListProps = {
    id: string;
    requesterId: string | null;
    followRef: React.RefObject<boolean>;
};

/** The messages, or why they are not here. */
function Conversation({
    live,
    canReply,
    ...list
}: ListProps & { live: boolean; canReply: boolean }) {
    const chat = useQuery(messagesQueries.chat(list.id, { live }));

    if (isAccessDenied(chat.error))
        return (
            <Alert tone="info">
                {`Your role cannot view this conversation.${canReply ? " You can still send a message." : ""}`}
            </Alert>
        );
    if (chat.data) return <Messages {...list} chat={chat.data} />;
    if (chat.isError)
        return (
            <Alert
                tone="warning"
                action={
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void chat.refetch()}
                    >
                        Try again
                    </Button>
                }
            >
                We could not load this conversation.
            </Alert>
        );
    return (
        <div aria-busy="true" className="flex flex-col gap-4">
            <span role="status" className="sr-only">
                Loading the conversation
            </span>
            <Skeleton className="h-16 w-3/4 rounded-lg" />
            <Skeleton className="h-16 w-3/4 self-end rounded-lg" />
        </div>
    );
}

function Messages({
    id,
    requesterId,
    followRef,
    chat,
}: ListProps & { chat: LoadedChat }) {
    const { messages } = chat;
    const { regionRef, remember } = useKeepPlace(messages, followRef);
    const olderRef = React.useRef<HTMLButtonElement>(null);
    const older = useMutation(
        messagesMutations.showOlder(useQueryClient(), id),
    );
    const before = olderThan(chat);

    const showOlder = (from: string) =>
        older.mutate(from, {
            onSuccess: now => {
                // The button is about to go, so its focus moves to the messages.
                if (
                    now &&
                    !olderThan(now) &&
                    document.activeElement === olderRef.current
                )
                    regionRef.current?.focus({ preventScroll: true });
            },
        });

    return (
        <div className="flex flex-col gap-4">
            <NewMessages messages={messages} requesterId={requesterId} />
            {before && (
                <Button
                    ref={olderRef}
                    variant="secondary"
                    size="sm"
                    className="self-center"
                    loading={older.isPending}
                    onClick={() => showOlder(before)}
                >
                    Show older messages
                </Button>
            )}
            {messages.length === 0 ? (
                <NoMessages />
            ) : (
                <div
                    ref={regionRef}
                    role="region"
                    aria-label="Messages with the requester"
                    // A region that scrolls must be reachable by keyboard.
                    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                    tabIndex={0}
                    onScroll={remember}
                    // `useKeepPlace` holds the place, so the browser must not.
                    className="focus-ring-inset relative max-h-112 overflow-y-auto rounded-lg [overflow-anchor:none]"
                >
                    <ol aria-label="Messages" className="flex flex-col gap-5">
                        {messages.toReversed().map(message => (
                            <MessageItem
                                key={message.id}
                                message={message}
                                theirs={isFromRequester(message, requesterId)}
                            />
                        ))}
                    </ol>
                </div>
            )}
        </div>
    );
}

/** One message: the requester's at the left, ours at the right. */
function MessageItem({
    message: { id, mine, senderName, type, body, sentAt },
    theirs,
}: {
    message: ChatMessage;
    theirs: boolean;
}) {
    return (
        <li
            data-message={id}
            className={cn(
                "flex w-full max-w-[85%] flex-col gap-1.5 sm:max-w-[75%]",
                !theirs && "self-end",
            )}
        >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-foreground text-sm font-semibold wrap-break-word">
                    {mine ? "You" : senderName || "Unknown sender"}
                </span>
                <span className="text-muted-foreground text-xs">
                    {when(sentAt)}
                </span>
            </div>
            <div
                className={cn(
                    "text-foreground rounded-lg px-3.5 py-3 text-base wrap-break-word whitespace-pre-line",
                    theirs
                        ? "bg-muted rounded-tl-none"
                        : "bg-brand-tint rounded-tr-none",
                )}
            >
                {type === "VOICE" ? (
                    <span className="flex items-start gap-2">
                        <MicIcon
                            aria-hidden="true"
                            className="mt-1 size-4 shrink-0"
                        />
                        Voice message. You cannot play it here.
                    </span>
                ) : (
                    body || NOT_RECORDED
                )}
            </div>
        </li>
    );
}

/** Tells a screen reader that the requester wrote, never that a colleague did. */
function NewMessages({
    messages,
    requesterId,
}: {
    messages: readonly ChatMessage[];
    requesterId: string | null;
}) {
    const newestId = messages[0]?.id;
    const [seen, setSeen] = React.useState({ newestId, news: "" });

    if (newestId !== seen.newestId) {
        const known = messages.findIndex(({ id }) => id === seen.newestId);
        const theirs = messages
            .slice(0, known < 0 ? undefined : known)
            .filter(message => isFromRequester(message, requesterId));
        const name = theirs[0]?.senderName || "the requester";
        const count = theirs.length;
        setSeen({
            newestId,
            news:
                count === 0
                    ? ""
                    : count === 1
                      ? `New message from ${name}`
                      : `${count} new messages from ${name}`,
        });
    }

    return (
        <div role="status" className="sr-only">
            {/* A new element each time, so the same words are said again. */}
            {seen.news && <span key={seen.newestId}>{seen.news}</span>}
        </div>
    );
}

/** A reply that reaches the requester in the app. */
function MessageBox({
    onSend,
}: {
    onSend: (text: string) => Promise<SaveResult>;
}) {
    const { formik, isLoading } = useTicketNoteController({
        max: MESSAGE_MAX,
        requiredMessage: "Enter a message",
        onSave: onSend,
    });

    return (
        <Form formik={formik} className="flex flex-col gap-5">
            <TextareaField
                label="Message"
                placeholder="Write a message to the requester…"
                required
                maxLength={MESSAGE_MAX}
                field={formik.getFieldProps("note")}
                meta={formik.getFieldMeta("note")}
            />
            <div className="flex justify-end">
                <SubmitButton formik={formik} loading={isLoading} size="lg">
                    Send Message
                </SubmitButton>
            </div>
        </Form>
    );
}
