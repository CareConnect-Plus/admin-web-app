import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import {
    messagesKeys,
    messagesMutations,
    messagesQueries,
    olderThan,
    type LoadedChat,
} from "@/features/communication/api/communicationQueries";
import type { ChatMessage } from "@/features/communication/types";
import { createTestQueryClient } from "@/lib/test/TestProviders";
import { server } from "@/mocks/node";

// covers: spec 0016 AC-11, AC-12, AC-13 (how a conversation is read and joined)

const ID = "chat-1";
const at = (n: number) => new Date(Date.UTC(2027, 0, 1, 0, n)).toISOString();
const message = (n: number, over: Partial<ChatMessage> = {}): ChatMessage => ({
    id: `m${n}`,
    senderId: "someone",
    senderName: "Daniel Obi",
    mine: false,
    type: "TEXT",
    body: `Message ${n}`,
    attachmentName: null,
    sentAt: at(n),
    read: true,
    ...over,
});
/** Messages `from` down to `to`, newest first. */
const range = (from: number, to: number) =>
    Array.from({ length: from - to + 1 }, (_, i) => message(from - i));
const ids = (chat?: LoadedChat) => chat?.messages.map(({ id }) => id);

let history: ChatMessage[];
/** The `before` of each read, null for a read of the newest. */
let reads: (string | null)[];
const serve = (answer?: (before: string | null) => Response | undefined) =>
    server.use(
        http.get("*/tenant/messages/:id", ({ request }) => {
            const query = new URL(request.url).searchParams;
            const before = query.get("before");
            const size = Number(query.get("size"));
            reads.push(before);
            const special = answer?.(before);
            if (special) return special;
            const rows = history.filter(
                ({ sentAt }) => !before || (sentAt ?? "") < before,
            );
            return HttpResponse.json({
                messages: rows.slice(0, size),
                hasMore: rows.length > size,
            });
        }),
    );

function setup() {
    const client = createTestQueryClient();
    const key = messagesKeys.chat(ID);
    return {
        client,
        now: () => client.getQueryData<LoadedChat>(key),
        check: () =>
            client.fetchQuery(messagesQueries.chat(ID, { live: true })),
        showOlder: (before: string) =>
            client
                .getMutationCache()
                .build(client, messagesMutations.showOlder(client, ID))
                .execute(before),
    };
}

beforeEach(() => {
    history = range(30, 1);
    reads = [];
    serve();
});

describe("reading a conversation", () => {
    it("reads only the newest 20 the first time", async () => {
        const chat = await setup().check();
        expect(ids(chat)).toEqual(
            ids({ messages: range(30, 11), hasMore: true }),
        );
        expect(chat.hasMore).toBe(true);
        expect(reads).toEqual([null]);
    });

    it("adds only what is new, in one read", async () => {
        const { check } = setup();
        await check();
        history = range(32, 1);
        expect(ids(await check())).toEqual(
            ids({ messages: range(32, 11), hasMore: true }),
        );
        expect(reads).toEqual([null, null]);
    });

    it("reads back until it meets the loaded messages", async () => {
        const { check } = setup();
        await check();
        history = range(85, 1);
        expect(ids(await check())).toEqual(
            ids({ messages: range(85, 11), hasMore: true }),
        );
        expect(reads.slice(1)).toEqual([null, at(66), at(46)]);
    });

    it("keeps the older messages already loaded, and that there are no more", async () => {
        const { check, showOlder, now } = setup();
        await check();
        await showOlder(at(11));
        expect(ids(now())).toHaveLength(30);
        expect(now()?.hasMore).toBe(false);
        history = range(31, 1);
        const chat = await check();
        expect(ids(chat)).toEqual(
            ids({ messages: range(31, 1), hasMore: false }),
        );
        expect(chat.hasMore).toBe(false);
    });

    it("keeps older messages that arrive while a check is running", async () => {
        const { check, showOlder } = setup();
        await check();
        let release = () => {};
        const held = new Promise<void>(resolve => (release = resolve));
        server.use(
            http.get(
                "*/tenant/messages/:id",
                async () => {
                    await held;
                    return HttpResponse.json({
                        messages: range(30, 11),
                        hasMore: true,
                    });
                },
                { once: true },
            ),
        );
        const checking = check();
        await new Promise(resolve => setTimeout(resolve, 20));
        await showOlder(at(11));
        release();
        expect(ids(await checking)).toHaveLength(30);
    });

    it("takes the newest copy of a message", async () => {
        history = [message(1, { read: false })];
        const { check } = setup();
        await check();
        history = [message(1, { read: true })];
        expect((await check()).messages).toEqual([message(1, { read: true })]);
    });

    it("stops when the server repeats itself instead of asking for ever", async () => {
        const { check } = setup();
        await check();
        const page = { messages: range(99, 80), hasMore: true };
        serve(() => HttpResponse.json(page));
        reads = [];
        expect(ids(await check())).toHaveLength(40);
        expect(reads).toHaveLength(2);
    });

    it("keeps what is loaded when a check fails partway", async () => {
        const { check, now } = setup();
        await check();
        history = range(85, 1);
        serve(before =>
            before ? HttpResponse.json({}, { status: 500 }) : undefined,
        );
        await expect(check()).rejects.toMatchObject({ status: 500 });
        expect(ids(now())).toEqual(
            ids({ messages: range(30, 11), hasMore: true }),
        );
    });
});

describe("olderThan", () => {
    it("is the oldest time, only while the server has more", () => {
        const messages = range(3, 2);
        expect(olderThan({ messages, hasMore: true })).toBe(at(2));
        expect(olderThan({ messages, hasMore: false })).toBeNull();
        expect(olderThan({ messages: [], hasMore: true })).toBeNull();
    });

    it("is null when the oldest message has no time", () => {
        const messages = [message(2), message(1, { sentAt: null })];
        expect(olderThan({ messages, hasMore: true })).toBeNull();
    });
});

describe("showing older messages", () => {
    it("asks the conversation again when older ones are refused", async () => {
        const { client, check, showOlder } = setup();
        await check();
        serve(() =>
            HttpResponse.json({ error: "PERMISSION_DENIED" }, { status: 403 }),
        );
        await expect(showOlder(at(11))).rejects.toMatchObject({ status: 403 });
        expect(client.getQueryState(messagesKeys.chat(ID))?.isInvalidated).toBe(
            true,
        );
    });
});
