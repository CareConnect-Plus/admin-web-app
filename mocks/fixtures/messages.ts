import type { ChatMessage } from "@/features/communication/types";
import {
    fromNow,
    MOCK_AGENTS,
    mockChatId,
    mockRequesterId,
} from "@/mocks/fixtures/support";

/*
 * STUB: made up conversations for the mock `messages` group, each on a support
 * ticket (spec 0016). TCK-1043 has more than one page.
 */

/** Whose message it is depends on who asks, so the handler adds `mine`. */
export type MockMessage = Omit<ChatMessage, "mine" | "read">;
/** Newest first, keyed by conversation id. */
export type MockChats = Record<string, MockMessage[]>;

/** Who sent it: the requester, or the agent in `MOCK_AGENTS`. */
type Line = readonly [from: "requester" | "agent", body: string | null];

const messageId = (ticket: number, n: number) =>
    `70000000-0000-4000-8000-${String(ticket * 1000 + n).padStart(12, "0")}`;

/** Lines in the order they were said, the last one `minutes` from now. */
const chat = (
    ticket: number,
    requester: string,
    agent: number,
    minutes: number,
    lines: readonly Line[],
): MockMessage[] =>
    lines
        .map(([from, body], n): MockMessage => ({
            id: messageId(ticket, n),
            senderId:
                from === "requester"
                    ? mockRequesterId(ticket)
                    : MOCK_AGENTS[agent].id,
            senderName:
                from === "requester" ? requester : MOCK_AGENTS[agent].name,
            // No text means a voice message.
            type: body === null ? "VOICE" : "TEXT",
            body,
            attachmentName: null,
            sentAt: fromNow(minutes - (lines.length - 1 - n) * 3),
        }))
        .reverse();

// prettier-ignore
const ROTA: readonly Line[] = [
    ["requester", "Hello, my weekend rota is empty again."],
    ["agent", "Hi Tunde, thanks for letting us know. Which weekend is it?"],
    ["requester", "This coming one, Saturday and Sunday."],
    ["agent", "Do you see the weekday visits?"],
    ["requester", "Yes, Monday to Friday are all there."],
    ["agent", "Which device are you using?"],
    ["requester", "The office laptop, and my phone shows the same."],
    ["agent", "Have you signed out and in again?"],
    ["requester", "Twice, with no change."],
    ["agent", "Thank you. Can the carers see their weekend visits?"],
    ["requester", "They can, so it is only the supervisor view."],
    ["agent", "That helps. Did it work last weekend?"],
    ["requester", "It did. It stopped on Tuesday."],
    ["agent", "Did anything change in your team on Tuesday?"],
    ["requester", "Two carers moved to my team that day."],
    ["agent", "Could you send me their names?"],
    ["requester", "Bisi Ogunleye and Emeka Nnadi."],
    ["agent", "I can see both of them. Their weekend shifts are still with the old team."],
    ["requester", "Could that hide everybody else's visits too?"],
    ["agent", "It should not, so I am checking it with the rota team."],
    ["requester", null],
    ["agent", "I am moving their shifts now."],
    ["requester", "Thank you, I will look again in a few minutes."],
    ["agent", "Please refresh the rota and tell me what you see."],
    ["requester", "Saturday is back, but Sunday is still empty."],
];

export const seedChats = (): MockChats => ({
    [mockChatId(1044)]: chat(1044, "Daniel Obi", 0, -195, [
        [
            "requester",
            "The PIN screen has been loading for ten minutes and I cannot check out.",
        ],
        ["requester", null],
    ]),
    [mockChatId(1043)]: chat(1043, "Tunde Adebayo", 0, -6, ROTA),
    [mockChatId(1042)]: chat(1042, "Gbemi Olatunde", 0, -1500, [
        ["requester", "I get a blank error when I submit my visit note."],
        ["agent", "Thank you, the platform team is working on it."],
        ["requester", "It works again after the update."],
    ]),
});
