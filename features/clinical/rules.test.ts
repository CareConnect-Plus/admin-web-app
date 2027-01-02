import { describe, expect, it } from "vitest";

import { BREACH_SCORE, DATA_GAP_HOURS, isWholeWithin } from "./rules";

// covers: spec 0011 AC-16 (the ranges, whole numbers only)

describe("isWholeWithin", () => {
    it.each([
        ["1", BREACH_SCORE],
        ["20", BREACH_SCORE],
        ["1", DATA_GAP_HOURS],
        ["168", DATA_GAP_HOURS],
    ])("takes %s, the edge of its range", (text, range) => {
        expect(isWholeWithin(text, range)).toBe(true);
    });

    it.each(["0", "21", "-1", "2.5", "1e1", "7h", " 7", ""])(
        "refuses %j as a breach score",
        text => {
            expect(isWholeWithin(text, BREACH_SCORE)).toBe(false);
        },
    );
});
