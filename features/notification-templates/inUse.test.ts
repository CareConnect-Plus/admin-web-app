import { beforeEach, describe, expect, it, vi } from "vitest";

import type { NotificationTemplate, TemplateInput } from "./types";
import { changeQuestion, missingTypes, templateInUse } from "./inUse";

// covers: spec 0026 AC-10, AC-11 and AC-13

const rule = vi.hoisted(() => ({ on: true }));
vi.mock("@/features/notification-templates/types", () => ({
    get NEWEST_IS_LAST_UPDATED() {
        return rule.on;
    },
}));
beforeEach(() => {
    rule.on = true;
});

const template = (
    name: string,
    type: NotificationTemplate["type"],
    day: number | null,
): NotificationTemplate => ({
    id: name,
    name,
    type,
    subject: "Hi",
    body: "Hello",
    updatedByName: null,
    updatedAt: day === null ? null : `2026-12-0${day}T09:00:00Z`,
});
const to = (
    type: NotificationTemplate["type"],
    name: string,
): TemplateInput => ({ type, name, subject: "Hi", body: "Hello" });

const old = template("Old", "SUSPENSION", 1);
const live = template("Live", "SUSPENSION", 2);
const tied = template("Tied", "SUSPENSION", 2);
const rate = template("Rate", "RATE_CHANGE", 1);

describe("templateInUse", () => {
    it("is the one updated last, and none when it is unclear or off", () => {
        expect(templateInUse([old, live], "SUSPENSION")).toBe(live);
        expect(templateInUse([live, tied, old], "SUSPENSION")).toBeNull();
        const untimed = template("Untimed", "SUSPENSION", null);
        expect(templateInUse([untimed], "SUSPENSION")).toBeNull();
        expect(templateInUse([untimed, old], "SUSPENSION")).toBe(old);
        rule.on = false;
        expect(templateInUse([old, live], "SUSPENSION")).toBeNull();
    });

    it("knows the types with no template", () => {
        expect(missingTypes([live, rate])).toEqual([
            "INVITATION",
            "SUBSCRIPTION_EXPIRY",
        ]);
    });
});

describe("changeQuestion", () => {
    const text = (...args: Parameters<typeof changeQuestion>) =>
        changeQuestion(...args)?.text ?? null;

    it("asks before a new template takes over", () => {
        const input = to("SUSPENSION", "New");
        expect(text([], null, input)).toBeNull();
        expect(text([old, live], null, input)).toBe(
            "Suspension emails will use New in place of Live.",
        );
        expect(text([live, tied], null, input)).toBe(
            "Suspension emails will use New from now on.",
        );
        rule.on = false;
        expect(text([live], null, input)).toBe(
            "Suspension emails will use New from now on.",
        );
    });

    it("asks before an edit takes over, but not for the one in use", () => {
        expect(text([old, live], live, to("SUSPENSION", "Live"))).toBeNull();
        expect(text([old, live], old, to("SUSPENSION", "Old"))).toBe(
            "Suspension emails will use Old in place of Live.",
        );
        rule.on = false;
        expect(text([old, live], old, to("SUSPENSION", "Old"))).toBeNull();
    });

    it("says what the old type falls back to, or that it stops", () => {
        const input = to("INVITATION", "Live");
        expect(text([old, live], live, input)).toBe(
            "Suspension emails will use Old.",
        );
        expect(text([old, live, tied], live, input)).toBe(
            "Suspension emails will use another Suspension template.",
        );
        // A spare one changes nothing for its old type.
        expect(text([old, live], old, input)).toBeNull();
        rule.on = false;
        expect(text([old, live], live, input)).toBeNull();
        expect(changeQuestion([live], live, input)).toMatchObject({
            title: "Change which emails are sent?",
            text: "Suspension emails will stop, because no other template has that type.",
            confirmLabel: "Save anyway",
        });
    });

    it("asks about both types at once", () => {
        expect(
            changeQuestion([live, rate], live, to("RATE_CHANGE", "Live")),
        ).toMatchObject({
            title: "Replace the template in use?",
            text: "Rate change emails will use Live in place of Rate. Suspension emails will stop, because no other template has that type.",
            confirmLabel: "Save and use it",
        });
    });
});
