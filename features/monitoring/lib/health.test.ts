import { describe, expect, it } from "vitest";

import { parseLimit } from "@/features/monitoring/hooks/useThresholdsController";
import type { HealthPoint } from "@/features/monitoring/types";

import {
    changeText,
    chartMarks,
    errorBars,
    isQueueCritical,
    meanOf,
    percentText,
    timeMarks,
} from "./health";

// covers: spec 0024 AC-3 to AC-6 and AC-8 (the figures behind the charts)

const point = (
    at: string,
    errorRatePercent: number | null,
    requests = 1,
): HealthPoint => ({ at, requests, averageResponseMs: 100, errorRatePercent });

describe("percentText and changeText", () => {
    it("keeps the decimals a figure has, and one when asked", () => {
        expect(percentText(99.98)).toBe("99.98%");
        expect(percentText(100)).toBe("100%");
        expect(percentText(2, 1)).toBe("2.0%");
    });

    it("signs a change, and leaves no change unsigned", () => {
        expect(changeText(0.01, "%")).toBe("+0.01%");
        expect(changeText(-12, "ms")).toBe("−12ms");
        expect(changeText(0, "%")).toBe("0%");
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
        expect(meanOf([], "errorRatePercent")).toBeNull();
        expect(errorBars([point("2026-12-28T23:00:00Z", 1)])).toHaveLength(1);
    });
});

describe("limits", () => {
    it("flags a queue only past the limit", () => {
        const queue = {
            id: "q",
            name: "Q",
            pending: 0,
            processing: 0,
            completed: 0,
            failed: 10,
        };
        expect(isQueueCritical(queue, 10)).toBe(false);
        expect(isQueueCritical({ ...queue, failed: 11 }, 10)).toBe(true);
    });

    it("reads a limit with or without its unit", () => {
        expect(parseLimit("300ms", "ms")).toBe(300);
        expect(parseLimit(" 99.9 % ", "%")).toBe(99.9);
        expect(parseLimit("10", "")).toBe(10);
        expect(parseLimit("10%", "ms")).toBeNull();
        expect(parseLimit("-1", "")).toBeNull();
        expect(parseLimit("fast", "ms")).toBeNull();
    });
});
