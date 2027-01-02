import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ratingSeries } from "@/features/reports/lib/trend";

import { RatingTrendChart } from "./RatingTrendChart";

// covers: spec 0014 AC-5 (a dot for each rated day, gaps, and every value for
// screen readers) and AC-4 (one rounding)

const WIDTH = 600;
const HEIGHT = 253;

class QuietResizeObserver implements ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
}

// jsdom has no layout, so give every element one size or nothing is drawn.
beforeEach(() => {
    vi.stubGlobal("ResizeObserver", QuietResizeObserver);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(WIDTH);
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(HEIGHT);
    // Recharts moves the tip on the next frame. Run it at once.
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => {
        run(0);
        return 0;
    });
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const rated = (
    date: string,
    averageRating: number | null,
    ratedVisits = 2,
) => ({
    date,
    averageRating,
    ratedVisits,
});
const show = (from: string, to: string, trend: ReturnType<typeof rated>[]) =>
    render(<RatingTrendChart points={ratingSeries({ from, to }, trend)} />)
        .container;

const dots = (container: HTMLElement) =>
    container.querySelectorAll(".recharts-area-dot");
/** How many separate pieces the line is drawn in. */
const pieces = (container: HTMLElement) =>
    container
        .querySelector(".recharts-area-curve")!
        .getAttribute("d")!
        .match(/M/g)!.length;
const cells = () =>
    within(screen.getByRole("table"))
        .getAllByRole("row")
        .slice(1)
        .map(row => row.textContent);

describe("RatingTrendChart", () => {
    it("draws a dot for each rated day and breaks the line at a gap", () => {
        const container = show("2026-12-01", "2026-12-05", [
            rated("2026-12-01", 4),
            rated("2026-12-02", 5),
            rated("2026-12-04", 3),
            rated("2026-12-05", 4),
        ]);
        expect(dots(container)).toHaveLength(4);
        expect(pieces(container)).toBe(2);
    });

    it("shows the only rated day as a dot", () => {
        const container = show("2026-12-01", "2026-12-07", [
            rated("2026-12-04", 4),
        ]);
        expect(dots(container)).toHaveLength(1);
    });

    it("gives screen readers every day, and never a 0 for a gap", () => {
        show("2026-12-01", "2026-12-03", [
            rated("2026-12-01", 4.35),
            rated("2026-12-03", null, 0),
        ]);
        expect(cells()).toEqual([
            "1 Dec 20264.42",
            "2 Dec 2026No ratings0",
            "3 Dec 2026No ratings0",
        ]);
    });

    it("says the day, its average and how many ratings on hover", () => {
        const container = show("2026-12-01", "2026-12-03", [
            rated("2026-12-01", 4),
            rated("2026-12-02", 4.35, 1),
            rated("2026-12-03", 4),
        ]);
        fireEvent.mouseMove(container.querySelector(".recharts-wrapper")!, {
            clientX: WIDTH / 2,
            clientY: HEIGHT / 2,
        });
        expect(
            container.querySelector(".recharts-tooltip-wrapper"),
        ).toHaveTextContent("2 Dec 20264.4 average from 1 rating");
    });

    it("draws nothing for a range without ratings, and says so", () => {
        const container = show("2026-12-01", "2026-12-07", []);
        expect(screen.getByText("No data available")).toBeInTheDocument();
        expect(container.querySelector(".recharts-wrapper")).toBeNull();
    });
});
