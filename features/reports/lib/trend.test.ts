import { describe, expect, it } from "vitest";

import { formatRating, ratingChange, ratingSeries } from "./trend";

// covers: spec 0014 (the daily chart and the change against the prior period)

describe("ratingSeries", () => {
    it("shows every day, with a gap where the API sent none", () => {
        expect(
            ratingSeries({ from: "2026-11-30", to: "2026-12-02" }, [
                { date: "2026-12-02", averageRating: 4.5, ratedVisits: 2 },
                { date: "2026-11-30", averageRating: 3, ratedVisits: 1 },
            ]),
        ).toEqual([
            { date: "2026-11-30", tick: "30", average: 3, count: 1 },
            { date: "2026-12-01", tick: "1", average: null, count: 0 },
            { date: "2026-12-02", tick: "2", average: 4.5, count: 2 },
        ]);
    });
});

describe("ratingChange", () => {
    it("is the difference between the averages as shown", () => {
        expect(ratingChange(4.16, 4.04)).toBe(0.2);
        expect(ratingChange(4.04, 4.16)).toBe(-0.2);
    });
    it("matches the averages on screen when one ends in 5", () => {
        expect([formatRating(4.35), formatRating(4.2)]).toEqual(["4.4", "4.2"]);
        expect(ratingChange(4.35, 4.2)).toBe(0.2);
    });
    it("needs both averages", () => {
        expect(ratingChange(4, null)).toBeNull();
        expect(ratingChange(null, 4)).toBeNull();
    });
});
