import { describe, expect, it } from "vitest";

import { capped, windowForMetrics, windowLabel } from "./range";
import { scaleMarks, trendBars } from "./trend";

// covers: spec 0023 AC-3 (what each range covers) and AC-4 (the bars)

const END = "2026-12-30";
const window = (from: string, to = END) => ({ from, to });

describe("windowForMetrics", () => {
    it("covers today, 7 days, or the month so far", () => {
        expect(windowForMetrics("daily", null, END)).toEqual(window(END));
        expect(windowForMetrics("weekly", null, END)).toEqual(
            window("2026-12-24"),
        );
        expect(windowForMetrics("monthly", null, END)).toEqual(
            window("2026-12-01"),
        );
    });

    it("uses a custom range, cut to the last 2 years of it", () => {
        expect(windowForMetrics("custom", window("2026-11-02"), END)).toEqual(
            window("2026-11-02"),
        );
        expect(capped(window("2020-01-01"))).toEqual(window("2024-12-31"));
        expect(windowForMetrics("custom", null, END)).toEqual(
            window("2026-12-01"),
        );
    });

    it("names the range", () => {
        expect(windowLabel("monthly", window("2026-12-01"))).toBe(
            "December 2026",
        );
        expect(windowLabel("daily", window(END))).toBe("30 Dec 2026");
        expect(windowLabel("custom", window("2026-12-24"))).toBe(
            "24 Dec 2026 to 30 Dec 2026",
        );
    });
});

describe("trendBars", () => {
    const labels = (from: string, weeks = false) =>
        trendBars([], window(from), weeks).map(bar => bar.label);

    it("keeps days 29 to 31 in Week 4 and loses no visits", () => {
        const points = [
            { date: "2026-12-07", visits: 5 },
            { date: "2026-12-08", visits: 7 },
            { date: "2026-12-22", visits: 1 },
            { date: "2026-12-30", visits: 2 },
        ];
        const bars = trendBars(points, window("2026-12-01"), true);
        expect(bars.map(bar => bar.label)).toEqual([
            "Week 1",
            "Week 2",
            "Week 3",
            "Week 4",
        ]);
        expect(bars.map(bar => bar.visits)).toEqual([5, 7, 0, 3]);
        expect(bars[3].span).toBe("22 Dec 2026 to 30 Dec 2026");
    });

    it("plots days, then weeks, then months", () => {
        expect(labels("2026-12-21")).toHaveLength(10);
        expect(labels("2026-12-20")).toEqual(["20 Dec", "27 Dec"]);
        expect(labels("2026-10-22")).toHaveLength(10);
        expect(labels("2026-10-21")).toEqual(["Oct 26", "Nov 26", "Dec 26"]);
    });
});

describe("scaleMarks", () => {
    it("has six even marks that reach the highest bar", () => {
        expect(scaleMarks(1393)).toEqual([0, 400, 800, 1200, 1600, 2000]);
        expect(scaleMarks(3)).toEqual([0, 1, 2, 3, 4, 5]);
        for (const max of [1, 5, 6, 99, 100, 101, 42650, 999999]) {
            const marks = scaleMarks(max);
            expect(marks[5]).toBeGreaterThanOrEqual(max);
            expect(marks.every(Number.isInteger)).toBe(true);
        }
    });
});
