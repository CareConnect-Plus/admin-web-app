import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    READ_ONLY,
    button,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import { moduleApi } from "@/lib/test/moduleApi";
import type { MockMessage } from "@/mocks/fixtures/messages";
import {
    MOCK_AGENTS,
    mockChatId,
    mockRequesterId,
    mockTicketId,
} from "@/mocks/fixtures/support";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { TicketDetailScreen } from "./detail/TicketDetailScreen";

// covers: spec 0016 AC-9, AC-11 to AC-14, on `/tenant/messages/{id}`

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const tickets = moduleApi("/support");
const messages = moduleApi("/messages");

let visibility: DocumentVisibilityState;
beforeEach(() => {
    vi.clearAllMocks();
    visibility = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(
        () => visibility,
    );
    vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    server.events.removeAllListeners();
});

const pass = (seconds: number) =>
    act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
async function setTab(next: DocumentVisibilityState) {
    visibility = next;
    act(() => void window.dispatchEvent(new Event("visibilitychange")));
    await pass(0.1);
}

async function openTicket(n: number, email?: string) {
    await renderPatients(<TicketDetailScreen id={mockTicketId(n)} />, {
        email,
    });
    await screen.findByRole("heading", { level: 1, name: `TCK-${n}` });
    const { default: userEvent } = await import("@testing-library/user-event");
    return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}
const card = () => within(screen.getByRole("region", { name: "Conversation" }));
const items = () =>
    within(card().getByRole("list", { name: "Messages" })).getAllByRole(
        "listitem",
    );
const loaded = () => card().findByRole("list", { name: "Messages" });
const box = () => card().getByRole("textbox", { name: /^Message/ });
const ticketNow = (n: number) =>
    getMockStore().support.tickets.find(
        ({ ticket }) => ticket.id === mockTicketId(n),
    )!;

let count = 0;
/** Somebody writes on TCK-`n` while the page is open. */
function arrives(n: number, body: string, over: Partial<MockMessage> = {}) {
    getMockStore().chats[mockChatId(n)].unshift({
        id: `arrived-${++count}`,
        senderId: mockRequesterId(n),
        senderName: "Tunde Adebayo",
        type: "TEXT",
        body,
        attachmentName: null,
        sentAt: new Date().toISOString(),
        ...over,
    });
}

describe("reading the conversation", () => {
    it("shows who said what, oldest first, with a label for voice", async () => {
        await openTicket(1044);
        await loaded();
        expect(items()).toHaveLength(2);
        expect(items()[0]).toHaveTextContent(
            /Daniel Obi.*The PIN screen has been loading/,
        );
        expect(items()[1]).toHaveTextContent(
            "Voice message. You cannot play it here.",
        );
    });

    it("loads older messages without a repeat or a gap", async () => {
        const user = await openTicket(1043);
        await loaded();
        expect(items()).toHaveLength(20);
        expect(items()[19]).toHaveTextContent(/Sunday is still empty/);
        // Ours sit on the other side from the requester's.
        expect(items()[18]).toHaveClass("self-end");
        expect(items()[19]).not.toHaveClass("self-end");

        await user.click(button("Show older messages"));
        await waitFor(() => expect(items()).toHaveLength(25));
        expect(items()[0]).toHaveTextContent(/my weekend rota is empty/);
        expect(new Set(items().map(item => item.textContent)).size).toBe(25);
        expect(
            screen.queryByRole("button", { name: "Show older messages" }),
        ).toBeNull();
        expect(
            card().getByRole("region", { name: /Messages with/ }),
        ).toHaveFocus();
    });

    it("says when nobody has written, and shows the first message", async () => {
        const reads = messages.recordReads();
        const user = await openTicket(1041);
        expect(card().getByText("No messages yet")).toBeVisible();
        expect(reads).toEqual([]);
        await user.type(box(), "We are on it");
        await user.click(button("Send Message"));
        await loaded();
        expect(items()).toHaveLength(1);
        expect(items()[0]).toHaveTextContent(/You.*We are on it/);
        expect(box()).toHaveValue("");
    });

    it("lets a reader follow without a box", async () => {
        await openTicket(1043, READ_ONLY);
        await loaded();
        expect(items()).toHaveLength(20);
        expect(card().queryByRole("textbox")).toBeNull();
    });
});

describe("the 30 second check", () => {
    it("adds a reply, announces it and keeps what you type", async () => {
        const user = await openTicket(1043);
        await loaded();
        await user.type(box(), "Half a sentence");
        arrives(1043, "Sunday is back too");
        await pass(31);
        await waitFor(() => expect(items()).toHaveLength(21));
        expect(items()[20]).toHaveTextContent("Sunday is back too");
        expect(box()).toHaveValue("Half a sentence");
        expect(
            card().getByText("New message from Tunde Adebayo"),
        ).toBeInTheDocument();
    });

    it("shows a colleague by name and never announces them", async () => {
        await openTicket(1043);
        await loaded();
        arrives(1043, "I will take this one", {
            senderId: MOCK_AGENTS[1].id,
            senderName: "Kemi Balogun",
        });
        await pass(31);
        await waitFor(() => expect(items()).toHaveLength(21));
        expect(items()[20]).toHaveTextContent(/Kemi Balogun/);
        expect(items()[20]).toHaveClass("self-end");
        expect(card().queryByText(/^New message/)).toBeNull();
    });

    it("waits on a hidden tab, then fills the whole gap", async () => {
        await openTicket(1043);
        await loaded();
        const reads = messages.recordReads();
        await setTab("hidden");
        for (let n = 1; n <= 45; n++) {
            arrives(1043, `Line ${n}`);
            vi.setSystemTime(Date.now() + 10);
        }
        await pass(65);
        expect(reads).toEqual([]);

        await setTab("visible");
        await waitFor(() => expect(items()).toHaveLength(65));
        expect(
            items()
                .slice(20)
                .map(item => item.textContent?.match(/Line \d+/)?.[0]),
        ).toEqual(Array.from({ length: 45 }, (_, n) => `Line ${n + 1}`));
    });

    it("keeps the messages when a check fails, and goes on", async () => {
        await openTicket(1043);
        await loaded();
        messages.failWith("get", "/:id", 500);
        await pass(31);
        expect(items()).toHaveLength(20);
        server.resetHandlers();
        arrives(1043, "Sunday is back too");
        await pass(31);
        await waitFor(() => expect(items()).toHaveLength(21));
    });

    it("follows when the platform team resolves the ticket", async () => {
        await openTicket(1043);
        await loaded();
        Object.assign(ticketNow(1043).ticket, { status: "RESOLVED" });
        await pass(31);
        await waitFor(() => expect(card().queryByRole("textbox")).toBeNull());
        expect(screen.queryByRole("button", { name: /Ticket$/ })).toBeNull();
        expect(items()).toHaveLength(20);

        const reads = messages.recordReads();
        await pass(65);
        expect(reads).toEqual([]);
    });
});

describe("a resolved ticket", () => {
    it("still shows its conversation, without a box (AC-14)", async () => {
        await openTicket(1042);
        await loaded();
        expect(items()).toHaveLength(3);
        expect(card().queryByRole("textbox")).toBeNull();
    });
});

describe("forms during the 30 second check", () => {
    it("keeps an escalation you are writing when it went to L3 (AC-12)", async () => {
        const user = await openTicket(1043);
        await user.click(button("Escalate to L3"));
        const summary = await screen.findByLabelText(
            /Summary for platform team/,
        );
        await user.type(summary, "Weekend visits");
        ticketNow(1043).ticket = {
            ...ticketNow(1043).ticket,
            status: "ESCALATED",
            level: "L3",
        };
        await pass(31);
        await waitFor(() =>
            expect(screen.getByText("Escalated")).toBeInTheDocument(),
        );
        expect(summary).toBeVisible();
        expect(summary).toHaveValue("Weekend visits");
    });

    it("shows the platform warning as soon as the page knows (AC-15)", async () => {
        const user = await openTicket(1043);
        await user.click(button("Resolve Ticket"));
        const note = await screen.findByLabelText(/Resolution note/);
        await user.type(note, "Rota sync");
        ticketNow(1043).ticket = { ...ticketNow(1043).ticket, level: "L3" };
        await pass(31);
        expect(
            await screen.findByText(/The platform team may still be/),
        ).toBeVisible();
        expect(note).toHaveValue("Rota sync");
    });

    it("still asks about a colleague the page already shows (AC-16)", async () => {
        const user = await openTicket(1044);
        const saves = tickets.recordSaves();
        await user.click(button("Assign Agent"));
        await user.click(await screen.findByLabelText(/Assign to/));
        await user.click(
            await screen.findByRole("option", { name: "Halima Bello" }),
        );
        ticketNow(1044).ticket = {
            ...ticketNow(1044).ticket,
            agentId: MOCK_AGENTS[1].id,
            agentName: "Kemi Balogun",
        };
        await pass(31);
        await user.click(button("Assign Ticket"));
        expect(await screen.findByRole("alertdialog")).toBeVisible();
        expect(saves).toEqual([]);
    });
});

describe("a conversation that cannot be read", () => {
    it("explains a refusal, still sends, and never asks again", async () => {
        messages.failWith("get", "/:id", 403, "PERMISSION_DENIED");
        const reads = messages.recordReads();
        const user = await openTicket(1043);
        expect(
            await card().findByText(
                "Your role cannot view this conversation. You can still send a message.",
            ),
        ).toBeVisible();
        const saves = tickets.recordSaves();
        await user.type(box(), "Try it now");
        await user.click(button("Send Message"));
        await waitFor(() => expect(box()).toHaveValue(""));
        expect(saves).toHaveLength(1);
        await pass(65);
        await setTab("hidden");
        await setTab("visible");
        expect(reads).toHaveLength(1);
    });

    it("takes the messages away when access is lost later", async () => {
        await openTicket(1043, READ_ONLY);
        await loaded();
        messages.failWith("get", "/:id", 403, "PERMISSION_DENIED");
        await pass(31);
        expect(
            await card().findByText("Your role cannot view this conversation."),
        ).toBeVisible();
        expect(card().queryByRole("list")).toBeNull();
    });

    it("offers Try again, and the ticket works meanwhile", async () => {
        messages.failWith("get", "/:id", 404);
        const user = await openTicket(1044);
        expect(
            await card().findByText("We could not load this conversation."),
        ).toBeVisible();
        await user.click(button("Start Progress"));
        expect(
            await screen.findByRole("button", { name: "Resolve Ticket" }),
        ).toBeVisible();
        server.resetHandlers();
        await user.click(button("Try again"));
        await loaded();
        expect(items()).toHaveLength(2);
    });

    it("shows a message that arrived although its answer was lost", async () => {
        const user = await openTicket(1043);
        await loaded();
        const saves = tickets.recordSaves();
        server.use(
            http.post("*/tenant/support/tickets/:id/message", () => {
                arrives(1043, "Did it help?", {
                    senderId: MOCK_AGENTS[0].id,
                    senderName: "Chidinma Eze",
                });
                return HttpResponse.error();
            }),
        );
        await user.type(box(), "Did it help?");
        await user.click(button("Send Message"));
        await waitFor(() => expect(items()).toHaveLength(21));
        expect(items()[20]).toHaveTextContent("Did it help?");
        expect(box()).toHaveValue("Did it help?");
        expect(saves).toHaveLength(1);
    });

    it("keeps the messages when older ones fail, and can try again (AC-13)", async () => {
        const user = await openTicket(1043);
        await loaded();
        messages.failWith("get", "/:id", 500);
        await user.click(button("Show older messages"));
        await waitFor(() => expect(notify.error).toHaveBeenCalled());
        expect(items()).toHaveLength(20);
        server.resetHandlers();
        await user.click(button("Show older messages"));
        await waitFor(() => expect(items()).toHaveLength(25));
    });
});

describe("messages that are out of the ordinary", () => {
    it("names an unknown sender, and a missing time (AC-11)", async () => {
        arrives(1044, "Who wrote this?", {
            senderId: null,
            senderName: null,
            sentAt: null,
        });
        await openTicket(1044);
        await loaded();
        expect(items()[2]).toHaveTextContent(
            /Unknown sender.*Not recorded.*Who wrote this\?/,
        );
        expect(items()[2]).not.toHaveClass("self-end");
    });

    it("shows HTML as plain text (security model)", async () => {
        const html = '<img src="x" onerror="alert(1)"><b>Hi</b>';
        arrives(1044, html);
        await openTicket(1044);
        await loaded();
        expect(items()[2]).toHaveTextContent(html);
        expect(items()[2].querySelector("img, b")).toBeNull();
    });

    it("counts several new messages in one announcement (AC-12)", async () => {
        await openTicket(1043);
        await loaded();
        arrives(1043, "First");
        arrives(1043, "Second");
        await pass(31);
        expect(
            await card().findByText("2 new messages from Tunde Adebayo"),
        ).toBeInTheDocument();
    });

    it("keeps focus on the button while more can load (AC-11)", async () => {
        for (let n = 1; n <= 20; n++) {
            vi.setSystemTime(Date.now() + 10);
            arrives(1043, `Line ${n}`);
        }
        const user = await openTicket(1043);
        await loaded();
        await user.click(button("Show older messages"));
        await waitFor(() => expect(items()).toHaveLength(40));
        expect(button("Show older messages")).toHaveFocus();
    });

    it("shows a refused message's reason and keeps the text (AC-16)", async () => {
        const user = await openTicket(1043);
        await loaded();
        tickets.failWith("post", "/tickets/:id/message", 422, "X", "Too long");
        await user.type(box(), "Did it help?");
        await user.click(button("Send Message"));
        expect(await card().findByText("Too long")).toBeVisible();
        expect(box()).toHaveValue("Did it help?");
        expect(items()).toHaveLength(20);
    });
});
