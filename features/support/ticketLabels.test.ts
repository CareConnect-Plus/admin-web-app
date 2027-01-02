import { describe, expect, it } from "vitest";

import {
    isFromRequester,
    plainWords,
    requesterLabel,
    ticketSlaLabel,
} from "./ticketLabels";

// covers: spec 0016 AC-4, AC-7, AC-11 (the words and sides on a ticket)

describe("isFromRequester", () => {
    it.each([
        ["the requester's id", "r1", false, "r1", true],
        ["the requester's id, even when mine", "r1", true, "r1", true],
        ["a colleague's id", "a1", false, "r1", false],
        ["your own id", "me", true, "r1", false],
        ["no sender, but mine", null, true, "r1", false],
        ["no sender and not mine", null, false, "r1", true],
        ["no sender, on a ticket that names nobody", null, true, null, false],
        ["a sender, on a ticket that names nobody", "a1", false, null, false],
    ])("with %s", (_, senderId, mine, requesterId, expected) => {
        expect(isFromRequester({ senderId, mine }, requesterId)).toBe(expected);
    });
});

describe("plainWords", () => {
    it("makes a code readable and leaves other text as sent", () => {
        expect(plainWords("APP_ACCESS")).toBe("App access");
        expect(plainWords("ROLE_CARER")).toBe("Carer");
        expect(plainWords("App access & PIN")).toBe("App access & PIN");
        expect(plainWords(null)).toBeNull();
        expect(plainWords("")).toBe("");
    });
});

describe("requesterLabel", () => {
    it.each([
        ["Daniel Obi", "CARER", "Daniel Obi (Carer)"],
        ["Daniel Obi", null, "Daniel Obi"],
        [null, "CARER", "Carer"],
        [null, null, null],
    ])("names %s, %s", (raisedByName, raisedByRole, expected) => {
        expect(requesterLabel({ raisedByName, raisedByRole })).toBe(expected);
    });
});

describe("ticketSlaLabel", () => {
    const now = new Date("2027-01-02T12:00:00Z");
    const slaDueAt = "2027-01-02T10:40:00Z";

    it("says a paused clock waits for the platform team", () => {
        expect(ticketSlaLabel({ slaStatus: "PAUSED", slaDueAt }, now)).toBe(
            "Paused (Awaiting L3)",
        );
    });
    it("counts how far past the deadline a breach is", () => {
        expect(ticketSlaLabel({ slaStatus: "BREACHED", slaDueAt }, now)).toBe(
            "Breached by 1h 20m",
        );
    });
});
