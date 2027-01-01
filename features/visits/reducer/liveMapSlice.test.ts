import { describe, expect, it } from "vitest";

import { logout } from "@/features/auth/reducer/authSlice";
import reducer, {
    concernsReceived,
    noticeClosed,
    selectConcerns,
} from "@/features/visits/reducer/liveMapSlice";

// covers: spec 0017 AC-14 (which concerns are new, and what is remembered)

type State = ReturnType<typeof reducer>;
const start = () => reducer(undefined, { type: "@@init" });
const answer = (state: State, at: number, ...visitIds: string[]) =>
    reducer(state, concernsReceived({ visitIds, at }));
const openIds = (state: State) =>
    selectConcerns({ liveMap: state })
        .filter(({ open }) => open)
        .map(({ visitId }) => visitId);

describe("liveMapSlice", () => {
    it("has no concerns before the first answer", () => {
        expect(selectConcerns({ liveMap: start() })).toEqual([]);
    });

    it("opens no notice for the first answer since sign in", () => {
        expect(openIds(answer(start(), 1, "a", "b"))).toEqual([]);
    });

    it("counts an empty first answer as the start", () => {
        const empty = answer(start(), 1);
        expect(openIds(answer(empty, 2, "a"))).toEqual(["a"]);
    });

    it("opens a notice only for a concern the last answer did not have", () => {
        const state = answer(answer(start(), 1, "a"), 2, "a", "b");
        expect(selectConcerns({ liveMap: state })).toEqual([
            { visitId: "a", noticedAt: 1, open: false },
            { visitId: "b", noticedAt: 2, open: true },
        ]);
    });

    it("keeps when a concern was first noticed", () => {
        const noticed = answer(answer(start(), 1), 2, "a");
        const [concern] = selectConcerns({
            liveMap: answer(noticed, 3, "a"),
        });
        expect(concern.noticedAt).toBe(2);
    });

    it("keeps a closed notice closed until the concern ends and returns", () => {
        const closed = reducer(
            answer(answer(start(), 1), 2, "a"),
            noticeClosed("a"),
        );
        expect(openIds(answer(closed, 3, "a"))).toEqual([]);
        expect(openIds(answer(answer(closed, 3), 4, "a"))).toEqual(["a"]);
    });

    it("ignores closing a notice that is already gone", () => {
        const state = answer(answer(start(), 1), 2, "a");
        expect(reducer(state, noticeClosed("gone"))).toEqual(state);
        expect(reducer(start(), noticeClosed("gone"))).toEqual(start());
    });

    it("forgets everything at sign out, so the next admin starts fresh", () => {
        const signedOut = reducer(answer(answer(start(), 1), 2, "a"), logout());
        expect(signedOut).toEqual(start());
        expect(openIds(answer(signedOut, 3, "a"))).toEqual([]);
    });
});
