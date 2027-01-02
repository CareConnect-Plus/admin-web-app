import { describe, expect, it } from "vitest";

import reducer, {
    runAnswered,
    runKey,
    runLost,
    runSent,
    selectRun,
} from "./runsSlice";

// covers: spec 0010 AC-16

const after = (...actions: Parameters<typeof reducer>[1][]) => ({
    runs: actions.reduce(reducer, reducer(undefined, { type: "start" })),
});

describe("runs that have no answer yet", () => {
    it("keeps a run from just before it is sent until it is answered", () => {
        expect(selectRun(after(), "a:payouts")).toBeNull();
        expect(selectRun(after(runSent("a:payouts")), "a:payouts")).toBe(
            "sending",
        );
        expect(
            selectRun(
                after(runSent("a:payouts"), runAnswered("a:payouts")),
                "a:payouts",
            ),
        ).toBeNull();
    });

    it("stays unanswered after a lost answer, and blocks no other run", () => {
        const state = after(runSent("a:payouts"), runLost("a:payouts"));
        expect(selectRun(state, "a:payouts")).toBe("unanswered");
        expect(selectRun(state, "a:collection")).toBeNull();
    });

    it("is kept apart for each organisation", () => {
        const user = (tenantSlug: string | null, organisationName: string) =>
            runKey({ tenantSlug, organisationName }, "payouts");
        expect(user("one", "Care")).not.toBe(user("two", "Care"));
        expect(user(null, "Care One")).not.toBe(user(null, "Care Two"));
    });
});
