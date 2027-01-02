import { beforeEach, describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { communicationApi } from "@/features/communication/api/communicationApi";
import { escalationsApi } from "@/features/escalations/api/escalationsApi";
import { supportApi } from "@/features/support/api/supportApi";
import { setSession } from "@/lib/api/session";
import {
    mockChatId,
    mockEscalatedId,
    mockTicketId,
} from "@/mocks/fixtures/support";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0016 and spec 0027 (the mock `support` and `messages` groups
// follow the contract, and check who is asking)

const signIn = async (email: string) =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
const PAGE = { page: 0, size: 10 };
const OPEN = mockTicketId(1044);
const STARTED = mockTicketId(1043);
const RESOLVED = mockTicketId(1042);
const references = (page: { items: { reference: string }[] }) =>
    page.items.map(({ reference }) => reference);

beforeEach(() => signIn("support@careconnect.test"));

describe("who may use the support endpoints", () => {
    it("refuses an admin without the Support permission", async () => {
        await signIn("finance@careconnect.test");
        await expect(supportApi.tickets(PAGE)).rejects.toMatchObject({
            status: 403,
        });
        await expect(
            communicationApi.chat(mockChatId(1043)),
        ).rejects.toMatchObject({ status: 403 });
    });

    it("lets a reader read but never act", async () => {
        await signIn("readonly@careconnect.test");
        expect((await supportApi.ticket(OPEN)).ticket.status).toBe("OPEN");
        await expect(supportApi.start(OPEN)).rejects.toMatchObject({
            status: 403,
        });
        await expect(supportApi.message(OPEN, "Hello")).rejects.toMatchObject({
            status: 403,
        });
        expect((await supportApi.ticket(OPEN)).ticket.status).toBe("OPEN");
    });

    it("keeps each portal out of the other's queue", async () => {
        await expect(escalationsApi.tickets(PAGE)).rejects.toMatchObject({
            status: 403,
        });
        await signIn("platform@careconnect.test");
        await expect(supportApi.tickets(PAGE)).rejects.toMatchObject({
            status: 403,
        });
    });
});

describe("the organisation's tickets", () => {
    it("joins every filter", async () => {
        const page = await supportApi.tickets({
            ...PAGE,
            status: "RESOLVED",
            level: "L2",
            search: "payout",
        });
        expect(references(page)).toEqual(["TCK-1038", "TCK-1034"]);
    });

    it("lets a resolved ticket change no more", async () => {
        await expect(supportApi.start(RESOLVED)).rejects.toMatchObject({
            status: 409,
        });
        await expect(
            supportApi.resolve(RESOLVED, "Once more"),
        ).rejects.toMatchObject({ status: 409 });
        await expect(supportApi.message(RESOLVED, "Hi")).rejects.toMatchObject({
            status: 409,
        });
    });

    it("escalates only once", async () => {
        const input = { reason: "CONFIRMED_BUG", summary: "It fails" } as const;
        expect(await supportApi.escalate(STARTED, input)).toMatchObject({
            ticket: { status: "ESCALATED", level: "L3", slaStatus: "PAUSED" },
            escalationSummary: "It fails",
        });
        await expect(supportApi.escalate(STARTED, input)).rejects.toMatchObject(
            { status: 409 },
        );
    });

    it("assigns active admins only", async () => {
        await expect(
            supportApi.assign(OPEN, { agentId: "nobody" }),
        ).rejects.toMatchObject({ status: 400 });
    });
});

describe("a ticket's conversation", () => {
    it("pages back from a time, newest first", async () => {
        const first = await communicationApi.chat(mockChatId(1043));
        expect(first.messages).toHaveLength(20);
        expect(first.hasMore).toBe(true);
        const rest = await communicationApi.chat(mockChatId(1043), {
            before: first.messages.at(-1)!.sentAt!,
        });
        expect(rest.messages).toHaveLength(5);
        expect(rest.hasMore).toBe(false);
    });

    it("marks as mine only what you sent yourself", async () => {
        await supportApi.message(STARTED, "Hello Tunde");
        const mine = async () =>
            (await communicationApi.chat(mockChatId(1043))).messages[0];
        expect(await mine()).toMatchObject({ body: "Hello Tunde", mine: true });
        await signIn("admin@careconnect.test");
        expect(await mine()).toMatchObject({
            body: "Hello Tunde",
            mine: false,
            senderName: "Stub Support Agent",
        });
    });

    it("answers 404 for one that does not exist", async () => {
        await expect(communicationApi.chat("nope")).rejects.toMatchObject({
            status: 404,
        });
    });
});

describe("the platform team's tickets", () => {
    beforeEach(() => signIn("platform@careconnect.test"));

    it("searches the organisation's name with the other filters", async () => {
        const page = await escalationsApi.tickets({
            ...PAGE,
            status: "RESOLVED",
            search: "hope",
        });
        expect(references(page)).toEqual(["TCK-1039"]);
    });

    it("resolves a ticket once", async () => {
        const id = mockEscalatedId(1044);
        expect(await escalationsApi.resolve(id, "Fixed")).toMatchObject({
            ticket: { status: "RESOLVED", slaStatus: "MISSED" },
            resolution: "Fixed",
        });
        await expect(escalationsApi.resolve(id, "Again")).rejects.toMatchObject(
            { status: 409 },
        );
    });
});
