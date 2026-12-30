import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CRITICAL_STUB } from "@/features/monitoring/stubs/health";
import type { HealthPoint } from "@/features/monitoring/types";

import { ErrorRatePanel, ResponseTimePanel } from "./HealthCharts";

// covers: spec 0024 AC-11, every chart value on hover and for screen readers

const WIDTH = 600;
const HEIGHT = 240;
/** The scale's labels, left of the plot. */
const SCALE_WIDTH = 48;
/** The bar chart insets its first and last bars by this much. */
const BAR_INSET = 16;

/** Recharts reads the element's size itself; this only has to exist. */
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

/** Five readings, six hours apart from midnight in Lagos. One is missing. */
const SERIES: HealthPoint[] = [
    { ms: 120, errors: 0.5 },
    { ms: 340, errors: 2 },
    { ms: null, errors: null },
    { ms: 180, errors: 1.25 },
    { ms: 1210, errors: 0 },
].map(({ ms, errors }, i) => ({
    at: new Date(
        Date.parse("2026-12-28T23:00:00Z") + i * 6 * 60 * 60 * 1000,
    ).toISOString(),
    requests: 100,
    averageResponseMs: ms,
    errorRatePercent: errors,
}));

const renderResponse = (series = SERIES) =>
    render(
        <ResponseTimePanel
            series={series}
            p95ResponseMs={300}
            maxResponseMs={300}
        />,
    ).container;

const renderErrors = (series = SERIES) =>
    render(
        <ErrorRatePanel
            series={series}
            errorRatePercent={1}
            maxErrorRatePercent={1.5}
        />,
    ).container;

/** What the chart's tip says with the pointer at `x`, or "" with no tip. */
function tipAt(container: HTMLElement, x: number) {
    const chart = container.querySelector(".recharts-wrapper")!;
    fireEvent.mouseMove(chart, { clientX: x, clientY: HEIGHT / 2 });
    return (
        container.querySelector(".recharts-tooltip-wrapper")?.textContent ?? ""
    );
}

/** The tip over each of `count` readings spread evenly across the plot. */
const tips = (container: HTMLElement, count: number, inset = 0) => {
    const start = SCALE_WIDTH + inset;
    const step = (WIDTH - inset - start) / (count - 1);
    return Array.from({ length: count }, (_, i) =>
        tipAt(container, start + i * step),
    );
};

/** Each row of the table that carries a chart's values, as [time, value]. */
const tableRows = (name: string | RegExp) =>
    within(screen.getByRole("table", { name }))
        .getAllByRole("row")
        .slice(1)
        .map(row => [
            within(row).getByRole("rowheader").textContent,
            within(row).getByRole("cell").textContent,
        ]);

describe("ResponseTimePanel", () => {
    it("shows each reading on hover, and no tip where one is missing", () => {
        expect(tips(renderResponse(), SERIES.length)).toEqual([
            "00:00120ms average response",
            "06:00340ms average response",
            "",
            "18:00180ms average response",
            "00:001,210ms average response",
        ]);
    });

    it("gives screen readers every reading and the verdict", () => {
        renderResponse();

        const rows = tableRows("Average response time by time of day");
        expect(rows.map(([time]) => time)).toEqual([
            "00:00",
            "06:00",
            "12:00",
            "18:00",
            "00:00",
        ]);
        expect(rows.map(([, value]) => value)).toEqual([
            "120ms",
            "340ms",
            expect.stringContaining("Not available"),
            "180ms",
            "1,210ms",
        ]);
        expect(
            screen.getByText(
                "The day averaged 463ms, above the 300ms threshold.",
            ),
        ).toBeInTheDocument();
    });

    it("says the same on hover as in the table, for a whole day", () => {
        const { series } = CRITICAL_STUB;
        const container = renderResponse([...series]);

        expect(tips(container, series.length)).toEqual(
            tableRows("Average response time by time of day").map(
                ([time, value]) => `${time}${value} average response`,
            ),
        );
    });
});

describe("ErrorRatePanel", () => {
    it("shows each bar's rate on hover, and no tip where one is missing", () => {
        expect(tips(renderErrors(), SERIES.length, BAR_INSET)).toEqual([
            "Around 12AM0.5% of requests failed",
            "Around 6AM2% of requests failed",
            "",
            "Around 6PM1.25% of requests failed",
            "Around 12AM0% of requests failed",
        ]);
    });

    it("gives screen readers every bar and the threshold", () => {
        renderErrors();

        expect(tableRows("Error rate by time of day, threshold 1.5%")).toEqual([
            ["12AM", "0.5%"],
            ["6AM", "2%"],
            ["12PM", expect.stringContaining("Not available")],
            ["6PM", "1.25%"],
            ["12AM", "0%"],
        ]);
    });
});

it("hides both drawings from screen readers, which get the tables", () => {
    for (const container of [renderResponse(), renderErrors()]) {
        expect(
            container
                .querySelector(".recharts-wrapper")!
                .closest("[aria-hidden]"),
        ).toHaveAttribute("aria-hidden", "true");
    }
});
