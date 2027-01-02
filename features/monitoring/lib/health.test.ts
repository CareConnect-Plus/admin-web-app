import { describe, expect, it } from "vitest";

import { parseLimit } from "@/features/monitoring/hooks/useThresholdsController";
import type { HealthPoint } from "@/features/monitoring/types";

import {
    chartMarks,
    errorBars,
    isAlone,
    meanErrorRate,
    percentText,
    timeMarks,
} from "./health";

// covers: spec 0024 AC-3 to AC-6 and AC-8 (the figures behind the charts)

const point = (
    at: string,
    errorRatePercent: number | null,
    requests = 1,
): HealthPoint => ({ at, requests, averageResponseMs: 100, errorRatePercent });

describe("percentText", () => {
    it("keeps the decimals a figure has, and one when asked", () => {
        expect(percentText(99.98)).toBe("99.98%");
        expect(percentText(100)).toBe("100%");
        expect(percentText(2, 1)).toBe("2.0%");
    });
});

describe("chartMarks", () => {
    it("gives the Figma's scales", () => {
        expect(chartMarks(412, 3)).toEqual([0, 200, 400, 600]);
        expect(chartMarks(2, 4)).toEqual([0, 0.5, 1, 1.5, 2]);
    });

    it("always reaches the highest value, and copes with none", () => {
        for (const highest of [0.07, 1.8, 9.99, 730, 12_345]) {
            expect(chartMarks(highest, 4).at(-1)).toBeGreaterThanOrEqual(
                highest,
            );
        }
        expect(chartMarks(0, 3).at(-1)).toBeGreaterThan(0);
    });
});

describe("errorBars", () => {
    it("weights each reading by its requests and groups it by nearest mark", () => {
        const series = [
            point("2026-12-28T23:00:00Z", 1, 1),
            point("2026-12-29T00:00:00Z", 3, 3),
            point("2026-12-29T11:00:00Z", null),
            point("2026-12-29T12:00:00Z", null),
            point("2026-12-29T23:00:00Z", 2),
        ];
        expect(
            errorBars(series).map(b => [b.label, b.errorRatePercent]),
        ).toEqual([
            ["12AM", 2.5],
            ["6AM", null],
            ["12PM", null],
            ["6PM", null],
            ["12AM", 2],
        ]);
    });

    it("copes with no readings and with one", () => {
        expect(errorBars([])).toEqual([]);
        expect(timeMarks([])).toEqual([]);
        expect(meanErrorRate([])).toBeNull();
        expect(errorBars([point("2026-12-28T23:00:00Z", 1)])).toHaveLength(1);
    });
});

describe("soon after a restart", () => {
    const every5 = (count: number) =>
        Array.from({ length: count }, (_, i) =>
            point(new Date(Date.UTC(2026, 11, 29, 8, 5 * i)).toISOString(), i),
        );

    it("marks no more moments than readings, and repeats no label", () => {
        for (const count of [1, 2, 3, 4, 5, 20]) {
            const bars = errorBars(every5(count));
            expect(bars).toHaveLength(Math.min(5, count));
            expect(new Set(bars.map(bar => bar.label)).size).toBe(bars.length);
            expect(bars.every(bar => bar.errorRatePercent !== null)).toBe(true);
        }
    });

    it("puts readings from one minute into one bar", () => {
        const bars = errorBars([
            point("2026-12-29T08:00:00Z", 1),
            point("2026-12-29T08:00:30Z", 3),
        ]);
        expect(bars.map(bar => bar.errorRatePercent)).toEqual([2]);
    });

    it("finds the readings a line cannot show", () => {
        const points = [5, null, 5, 5, null, 5].map((responseMs, at) => ({
            at,
            responseMs,
        }));
        expect(points.map((_, i) => isAlone(points, i))).toEqual([
            true,
            false,
            false,
            false,
            false,
            true,
        ]);
    });
});

describe("limits", () => {
    it("reads a limit with or without its unit", () => {
        expect(parseLimit("300ms", "ms")).toBe(300);
        expect(parseLimit(" 99.9 % ", "%")).toBe(99.9);
        expect(parseLimit("10", "")).toBe(10);
        expect(parseLimit("10%", "ms")).toBeNull();
        expect(parseLimit("-1", "")).toBeNull();
        expect(parseLimit("fast", "ms")).toBeNull();
    });
});
