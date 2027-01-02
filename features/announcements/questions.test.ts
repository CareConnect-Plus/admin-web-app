import { describe, expect, it } from "vitest";

import type {
    Announcement,
    AnnouncementInput,
} from "@/features/announcements/types";
import { seedAnnouncements } from "@/mocks/fixtures/announcements";

import { sendQuestion } from "./questions";
import { findRepeat } from "./safety";

// covers: spec 0026 AC-6 and AC-7

const input = (changes: Partial<AnnouncementInput>): AnnouncementInput => ({
    title: "Hello",
    body: "News.",
    delivery: "BOTH",
    audience: "ALL",
    audienceIds: [],
    action: "SEND",
    ...changes,
});
const NAMES: Record<string, string> = {
    E: "Enterprise",
    P: "Pro",
    S: "Starter",
    b: "Bright Care",
};
const asked = (changes: Partial<AnnouncementInput>) =>
    sendQuestion(input(changes), id => NAMES[id]).text;

describe("the send question", () => {
    it.each([
        [{}, "all tenants by in app message and email"],
        [{ delivery: "IN_APP" }, "all tenants by in app message"],
        [
            { audience: "PLANS", audienceIds: ["E", "P", "S"] },
            "tenants on Enterprise, Pro and Starter by",
        ],
        [
            { audience: "PLANS", audienceIds: ["E", "gone"] },
            "tenants on 2 chosen plans by",
        ],
        [{ audience: "TENANTS", audienceIds: ["b"] }, "of Bright Care by"],
        [{ audience: "TENANTS", audienceIds: ["?"] }, "of 1 chosen tenant by"],
        [
            { audience: "TENANTS", audienceIds: ["b", "c", "d"] },
            "of 3 chosen tenants by",
        ],
    ] as [Partial<AnnouncementInput>, string][])(
        "names who %j reaches",
        (changes, text) => expect(asked(changes)).toContain(text),
    );
});

describe("findRepeat", () => {
    const made = (id: string, changes: Partial<Announcement>) => ({
        ...seedAnnouncements()[0],
        ...input({}),
        id,
        ...changes,
    });

    it("names the one written last, and never a cancelled one", () => {
        const found = findRepeat(
            [
                made("old", { createdAt: "2026-12-01T09:00:00Z" }),
                made("new", { createdAt: "2026-12-02T09:00:00Z" }),
                made("cancelled", {
                    createdAt: "2026-12-03T09:00:00Z",
                    status: "CANCELLED",
                }),
                made("other", {
                    createdAt: "2026-12-04T09:00:00Z",
                    body: "Other",
                }),
            ],
            input({}),
        );
        expect(found?.id).toBe("new");
        expect(findRepeat([], input({}))).toBeNull();
    });
});
