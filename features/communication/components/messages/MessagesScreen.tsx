"use client";

import * as React from "react";
import { SearchIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Form } from "@/components/form/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { nowIso, wait } from "@/features/clinical/components/ClinicalBits";
import {
    ChatFilledIcon,
    ComposeIcon,
    PlusIcon,
    ReadTickIcon,
} from "@/features/communication/components/icons";
import {
    ComposerBox,
    PersonAvatar,
    dayLabel,
    messageTime,
} from "@/features/communication/components/messages/MessageBits";
import { NewMessageSheet } from "@/features/communication/components/messages/NewMessageSheet";
import { useSendMessageController } from "@/features/communication/hooks/useSendMessageController";
import {
    CONVERSATIONS_STUB,
    MESSAGE_PEOPLE,
    byLatest,
    lastMessage,
    matchesConversation,
    type ChatMessage,
    type Conversation,
} from "@/features/communication/stubs/messages";
import { Can } from "@/features/permissions/components/Can";
import { formatActivityTime, toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

type ListTab = "all" | "unread" | "archived";

const LIST_TABS: { value: ListTab; label: string }[] = [
    { value: "all", label: "All" },
    { value: "unread", label: "Unread" },
    { value: "archived", label: "Archived" },
];

const inTab = (c: Conversation, tab: ListTab) =>
    tab === "archived"
        ? c.archived
        : !c.archived && (tab === "all" || c.unread);

/**
 * Internal Messaging (spec 0015): conversations on the left with All, Unread
 * and Archived tabs and a search, the open conversation on the right, and the
 * New Message panel. The open conversation lives in the URL (`?c=`). The page
 * runs edge to edge under the header, as in the Figma. UI only.
 */
export function MessagesScreen(props: { conversations?: Conversation[] }) {
    return (
        <div className="-mx-8 -mt-8 -mb-12 flex h-[calc(100dvh-65px)] min-h-[560px]">
            <React.Suspense fallback={null}>
                <Messages {...props} />
            </React.Suspense>
        </div>
    );
}

function Messages({
    conversations: initial = CONVERSATIONS_STUB, // STUB: becomes the conversations query
}: {
    conversations?: Conversation[];
}) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    // STUB: the server's conversations after each action, kept locally.
    const [conversations, setConversations] = React.useState(initial);
    const [tab, setTab] = React.useState<ListTab>("all");
    const [query, setQuery] = React.useState("");
    const [composing, setComposing] = React.useState(false);

    const openId = searchParams.get("c");
    const open = conversations.find(c => c.id === openId) ?? null;

    const update = (id: string, change: (c: Conversation) => Conversation) =>
        setConversations(list => list.map(c => (c.id === id ? change(c) : c)));

    const select = (id: string) => {
        update(id, c => ({ ...c, unread: false })); // STUB: becomes the mark read mutation
        const params = new URLSearchParams(searchParams.toString());
        params.set("c", id);
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    };

    const send = async (id: string, text: string) => {
        await wait(300); // STUB: becomes the send message mutation
        const message: ChatMessage = {
            id: `${id}-${Date.now()}`,
            from: "me",
            text,
            at: nowIso(),
        };
        update(id, c => ({
            ...c,
            typing: false,
            messages: [...c.messages, message],
        }));
    };

    const toggleArchive = (c: Conversation) => {
        update(c.id, current => ({ ...current, archived: !current.archived })); // STUB: becomes the archive mutation
        notify.success(
            c.archived ? "Conversation restored" : "Conversation archived",
            c.archived
                ? `${c.person.name} is back in your messages.`
                : `${c.person.name} moved to Archived.`,
        );
    };

    const sendNew = async (recipientId: string, text: string) => {
        await wait(400); // STUB: becomes the start conversation mutation
        const person = MESSAGE_PEOPLE.find(p => p.id === recipientId)!;
        const existing = conversations.find(c => c.person.id === recipientId);
        const id = existing?.id ?? `c-${recipientId}-${Date.now()}`;
        const message: ChatMessage = {
            id: `${id}-${Date.now()}`,
            from: "me",
            text,
            at: nowIso(),
        };
        setConversations(list =>
            existing
                ? list.map(c =>
                      c.id === id
                          ? {
                                ...c,
                                archived: false,
                                messages: [...c.messages, message],
                            }
                          : c,
                  )
                : [
                      {
                          id,
                          person,
                          unread: false,
                          archived: false,
                          typing: false,
                          messages: [message],
                      },
                      ...list,
                  ],
        );
        setComposing(false);
        setTab("all");
        setQuery("");
        select(id);
        notify.success(
            "Message sent",
            `Your message to ${person.name} was sent.`,
        );
    };

    const sheet = (
        <NewMessageSheet
            open={composing}
            onOpenChange={setComposing}
            onSend={sendNew}
        />
    );

    if (conversations.length === 0) {
        return (
            <>
                <NoConversations onCompose={() => setComposing(true)} />
                {sheet}
            </>
        );
    }

    const visible = conversations
        .filter(c => inTab(c, tab) && matchesConversation(c, query))
        .sort(byLatest);
    const activeCount = conversations.filter(c => !c.archived).length;

    return (
        <>
            <ConversationList
                tab={tab}
                onTabChange={setTab}
                query={query}
                onQueryChange={setQuery}
                conversations={visible}
                activeCount={activeCount}
                openId={open?.id ?? null}
                onSelect={select}
                onCompose={() => setComposing(true)}
            />
            {open ? (
                <Thread
                    key={open.id}
                    conversation={open}
                    onSend={text => send(open.id, text)}
                    onToggleArchive={() => toggleArchive(open)}
                />
            ) : (
                <NoThread />
            )}
            {sheet}
        </>
    );
}

/** The Figma "No conversation yet" state, with New Message. */
function NoConversations({ onCompose }: { onCompose: () => void }) {
    return (
        <section
            aria-labelledby="no-conversations"
            className="bg-muted flex flex-1 flex-col items-center justify-center p-6 text-center"
        >
            <div className="flex flex-col items-center gap-3">
                <span
                    aria-hidden="true"
                    className="bg-card text-foreground flex size-12 items-center justify-center rounded-full"
                >
                    <ChatFilledIcon />
                </span>
                <h1
                    id="no-conversations"
                    className="text-foreground text-lg font-semibold"
                >
                    No conversation yet
                </h1>
                <p className="text-subtle-foreground max-w-[346px] text-sm text-pretty">
                    Start a new conversation with a carer, supervisor, or
                    patient.
                </p>
                <Can permission="COMMUNICATION.write">
                    <Button size="lg" onClick={onCompose} className="text-base">
                        <PlusIcon className="size-6" />
                        New Message
                    </Button>
                </Can>
            </div>
        </section>
    );
}

function ConversationList({
    tab,
    onTabChange,
    query,
    onQueryChange,
    conversations,
    activeCount,
    openId,
    onSelect,
    onCompose,
}: {
    tab: ListTab;
    onTabChange: (tab: ListTab) => void;
    query: string;
    onQueryChange: (query: string) => void;
    conversations: Conversation[];
    activeCount: number;
    openId: string | null;
    onSelect: (id: string) => void;
    onCompose: () => void;
}) {
    const searchId = React.useId();
    const panelId = React.useId();
    const now = new Date();

    return (
        <section
            aria-labelledby="messages-title"
            className="bg-muted border-border flex w-[360px] shrink-0 flex-col border-r"
        >
            <Tabs
                value={tab}
                onValueChange={value => onTabChange(value as ListTab)}
                className="min-h-0 flex-1 gap-0"
            >
                <div className="bg-card border-border flex flex-col gap-5 border-b">
                    <div className="flex items-center gap-4 px-6 pt-5">
                        <div className="flex flex-1 items-center gap-2">
                            <h1
                                id="messages-title"
                                className="text-foreground text-lg font-semibold"
                            >
                                Messages
                            </h1>
                            <Badge
                                tone="neutral"
                                aria-label={`${activeCount} conversations`}
                            >
                                {String(activeCount)}
                            </Badge>
                        </div>
                        <Can permission="COMMUNICATION.write">
                            <Button
                                variant="secondary"
                                size="icon-sm"
                                aria-label="New message"
                                onClick={onCompose}
                            >
                                <ComposeIcon />
                            </Button>
                        </Can>
                    </div>
                    <div className="px-4 pb-5">
                        <TabsList
                            aria-label="Conversation filter"
                            activateOnFocus={false}
                            className="bg-muted h-9 w-full"
                        >
                            {LIST_TABS.map(item => (
                                <TabsTrigger
                                    key={item.value}
                                    value={item.value}
                                    aria-controls={panelId}
                                    className="font-semibold"
                                >
                                    {item.label}
                                </TabsTrigger>
                            ))}
                        </TabsList>
                    </div>
                </div>

                <div role="search" className="relative px-4 py-3">
                    <label htmlFor={searchId} className="sr-only">
                        Search conversations
                    </label>
                    <SearchIcon
                        aria-hidden="true"
                        className="text-muted-foreground pointer-events-none absolute top-1/2 left-7 size-5 -translate-y-1/2"
                    />
                    <Input
                        id={searchId}
                        type="search"
                        value={query}
                        onChange={event => onQueryChange(event.target.value)}
                        placeholder="Search"
                        autoComplete="off"
                        className="h-9 pl-10"
                    />
                </div>

                <TabsContent
                    value={tab}
                    id={panelId}
                    tabIndex={-1}
                    className="min-h-0 flex-1 overflow-y-auto outline-none"
                >
                    {conversations.length === 0 ? (
                        <p className="text-muted-foreground px-6 py-10 text-center text-sm">
                            {query.trim()
                                ? `No conversations match “${query.trim()}”.`
                                : {
                                      all: "No conversations yet.",
                                      unread: "You’re all caught up.",
                                      archived: "No archived conversations.",
                                  }[tab]}
                        </p>
                    ) : (
                        <ul>
                            {conversations.map(c => (
                                <li key={c.id}>
                                    <ConversationRow
                                        conversation={c}
                                        selected={c.id === openId}
                                        now={now}
                                        onSelect={() => onSelect(c.id)}
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                </TabsContent>
            </Tabs>
        </section>
    );
}

/** One conversation: unread dot, avatar, name and role, time, preview. */
function ConversationRow({
    conversation: c,
    selected,
    now,
    onSelect,
}: {
    conversation: Conversation;
    selected: boolean;
    now: Date;
    onSelect: () => void;
}) {
    const last = lastMessage(c);
    return (
        <button
            type="button"
            onClick={onSelect}
            aria-current={selected ? "true" : undefined}
            className={cn(
                "border-border focus-ring flex w-full flex-col gap-4 border-b py-4 pr-4 pl-3 text-left transition-colors",
                selected ? "bg-card" : "hover:bg-card",
            )}
        >
            <span className="flex w-full items-start gap-4">
                <span className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                        aria-hidden="true"
                        className={cn(
                            "bg-primary size-2 shrink-0 rounded-full",
                            !c.unread && "invisible",
                        )}
                    />
                    <PersonAvatar person={c.person} />
                    <span className="flex min-w-0 flex-col">
                        <span className="text-foreground truncate text-sm font-semibold">
                            {c.person.name}
                        </span>
                        <span className="text-subtle-foreground truncate text-xs">
                            {c.person.role}
                        </span>
                    </span>
                    {c.unread && <span className="sr-only">Unread</span>}
                </span>
                {last && (
                    <time
                        dateTime={last.at}
                        className="text-subtle-foreground shrink-0 text-sm"
                    >
                        {formatActivityTime(last.at, now)}
                    </time>
                )}
            </span>
            {last && (
                <span className="text-subtle-foreground line-clamp-3 pl-5 text-sm">
                    {last.from === "me" ? `You: ${last.text}` : last.text}
                </span>
            )}
        </button>
    );
}

/** The right pane before a conversation is chosen, as in the Figma. */
function NoThread() {
    return (
        <section
            aria-label="Conversation"
            className="bg-muted flex min-w-0 flex-1 flex-col"
        >
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
                <span
                    aria-hidden="true"
                    className="bg-card text-foreground flex size-12 items-center justify-center rounded-full"
                >
                    <ChatFilledIcon />
                </span>
                <h2 className="text-foreground text-lg font-semibold">
                    Select a conversation
                </h2>
                <p className="text-subtle-foreground max-w-[310px] text-sm text-pretty">
                    Choose a conversation from the list to view its messages,
                    participants and activity.
                </p>
            </div>
            <Can permission="COMMUNICATION.write">
                <div className="px-6 pb-5">
                    <ComposerBox
                        id="no-thread-composer"
                        label="Message"
                        value=""
                        onChange={() => {}}
                        disabled
                    />
                </div>
            </Can>
        </section>
    );
}

function Thread({
    conversation: c,
    onSend,
    onToggleArchive,
}: {
    conversation: Conversation;
    onSend: (text: string) => Promise<void>;
    onToggleArchive: () => void;
}) {
    const scrollRef = React.useRef<HTMLDivElement>(null);
    const composerId = React.useId();
    const { formik, isLoading } = useSendMessageController({ onSend });
    const now = new Date();

    // Keep the newest message in view on open and after each send.
    const count = c.messages.length;
    React.useEffect(() => {
        const node = scrollRef.current;
        if (node) node.scrollTop = node.scrollHeight;
    }, [count, c.typing]);

    const days = groupByDay(c.messages);

    return (
        <section
            aria-labelledby="thread-title"
            className="bg-muted flex min-w-0 flex-1 flex-col"
        >
            <header className="bg-card border-border flex items-center justify-between gap-4 border-b px-6 py-5">
                <div className="flex min-w-0 items-center gap-2">
                    <PersonAvatar person={c.person} />
                    <div className="flex min-w-0 flex-col">
                        <h2
                            id="thread-title"
                            className="text-foreground truncate text-sm font-semibold"
                        >
                            {c.person.name}
                        </h2>
                        <span className="text-subtle-foreground text-xs">
                            {c.person.role}
                        </span>
                    </div>
                </div>
                <Can permission="COMMUNICATION.write">
                    <Button variant="secondary" onClick={onToggleArchive}>
                        <PlusIcon />
                        {c.archived ? "Unarchive" : "Archive"}
                    </Button>
                </Can>
            </header>

            <div
                ref={scrollRef}
                className="min-h-0 flex-1 overflow-y-auto px-4 pt-6 pb-8"
            >
                <div className="flex flex-col gap-6">
                    {days.map(day => (
                        <div key={day.key} className="flex flex-col gap-6">
                            <div className="flex items-center gap-2">
                                <span
                                    aria-hidden="true"
                                    className="bg-border h-px flex-1"
                                />
                                <h3 className="text-subtle-foreground text-sm font-medium">
                                    {dayLabel(day.messages[0].at, now)}
                                </h3>
                                <span
                                    aria-hidden="true"
                                    className="bg-border h-px flex-1"
                                />
                            </div>
                            <ol className="flex flex-col gap-4">
                                {day.messages.map(message => (
                                    <MessageRow
                                        key={message.id}
                                        conversation={c}
                                        message={message}
                                        now={now}
                                    />
                                ))}
                            </ol>
                        </div>
                    ))}
                    {c.typing && <Typing conversation={c} />}
                </div>
            </div>

            <Can permission="COMMUNICATION.write">
                <Form formik={formik} className="px-6 pb-5">
                    <ComposerBox
                        id={composerId}
                        label={`Message ${c.person.name}`}
                        value={formik.values.text}
                        onChange={value => formik.setFieldValue("text", value)}
                        sending={isLoading}
                        error={
                            formik.submitCount > 0
                                ? formik.errors.text
                                : undefined
                        }
                    />
                </Form>
            </Can>
        </section>
    );
}

function groupByDay(messages: ChatMessage[]) {
    const days: { key: string; messages: ChatMessage[] }[] = [];
    for (const message of messages) {
        const key = toIsoDate(message.at);
        const last = days[days.length - 1];
        if (last?.key === key) last.messages.push(message);
        else days.push({ key, messages: [message] });
    }
    return days;
}

const BUBBLE =
    "bg-card border-border text-foreground rounded-md border px-3 py-2 text-sm text-pretty whitespace-pre-line break-words";

/** Theirs on the left with their avatar; the admin's on the right as "You". */
function MessageRow({
    conversation: c,
    message,
    now,
}: {
    conversation: Conversation;
    message: ChatMessage;
    now: Date;
}) {
    const time = (
        <time
            dateTime={message.at}
            className="text-subtle-foreground shrink-0 text-xs"
        >
            {messageTime(message.at, now)}
        </time>
    );

    if (message.from === "me") {
        return (
            <li className="flex justify-end pl-8">
                <div className="flex w-full max-w-[560px] flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                        <span className="text-muted-foreground flex-1 truncate text-sm font-medium">
                            You
                        </span>
                        <span className="flex items-center gap-0.5">
                            {time}
                            <ReadTickIcon className="text-primary" />
                            <span className="sr-only">Read</span>
                        </span>
                    </div>
                    <p className={cn(BUBBLE, "rounded-tr-none")}>
                        {message.text}
                    </p>
                </div>
            </li>
        );
    }

    return (
        <li className="flex pr-8">
            <div className="flex w-full max-w-[560px] gap-3">
                <PersonAvatar person={c.person} />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                        <span className="text-foreground flex-1 truncate text-sm font-semibold">
                            {c.person.name}
                        </span>
                        {time}
                    </div>
                    <p className={cn(BUBBLE, "rounded-tl-none")}>
                        {message.text}
                    </p>
                </div>
            </div>
        </li>
    );
}

// Each dot starts a little later, so they ripple.
const TYPING_DOTS = [
    "[animation-delay:0ms]",
    "[animation-delay:150ms]",
    "[animation-delay:300ms]",
];

/** The Figma loading dots under the other person's name. */
function Typing({ conversation: c }: { conversation: Conversation }) {
    return (
        <div className="flex gap-3 pr-8">
            <PersonAvatar person={c.person} />
            <div className="flex flex-col gap-1.5">
                <span className="text-foreground text-sm font-semibold">
                    {c.person.name}
                </span>
                <span
                    role="status"
                    className="bg-card border-border flex h-[26px] w-fit items-center gap-1 rounded-md rounded-tl-none border p-2.5"
                >
                    <span className="sr-only">{`${c.person.name} is typing`}</span>
                    {TYPING_DOTS.map(delay => (
                        <span
                            key={delay}
                            aria-hidden="true"
                            className={cn(
                                "bg-subtle-foreground size-1 rounded-full motion-safe:animate-bounce",
                                delay,
                            )}
                        />
                    ))}
                </span>
            </div>
        </div>
    );
}
