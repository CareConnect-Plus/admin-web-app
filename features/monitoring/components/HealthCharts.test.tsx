import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { HealthPoint } from "@/features/monitoring/types";
import { seedHealth } from "@/mocks/fixtures/monitoring";

import { ErrorRatePanel, ResponseTimePanel } from "./HealthCharts";

// covers: spec 0024 AC-3 and AC-4 (colours), and AC-11, every chart value on
// hover and for screen readers

const WIDTH = 600;
const HEIGHT = 240;
/** The scale's labels, left of the plot. */
const SCALE_WIDTH = 48;
/** The bar chart insets its first and last bars by this much. */
const BAR_INSET = 24;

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

const renderResponse = (series = SERIES, averageResponseMs = 463) =>
    render(
        <ResponseTimePanel
            series={series}
            averageResponseMs={averageResponseMs}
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

        const rows = tableRows(/^Average response time by time of day/);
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
        const panel = within(
            screen.getByRole("region", { name: "API response time" }),
        );
        expect(panel.getByText("463ms")).toBeInTheDocument();
        expect(panel.getByText("Critical")).toBeInTheDocument();
        expect(panel.getByText(/threshold 300ms$/)).toBeInTheDocument();
    });

    it("is red by the server's average, not by a single high reading", () => {
        const line = (average: number) =>
            renderResponse(SERIES, average)
                .querySelector(".recharts-line-curve")!
                .getAttribute("stroke");

        // AC-3. One reading is 1,210ms in both.
        expect(line(301)).toBe("var(--meter-danger)");
        expect(line(300)).toBe("var(--chart-2)");
    });

    it("centres the time under a single reading", () => {
        renderResponse([SERIES[0]]);
        const label = screen.getByText("12AM", { selector: "svg text" });
        expect(label).toHaveAttribute("text-anchor", "middle");
    });

    it("draws a dot only for a reading with no neighbour", () => {
        const dots = (series: HealthPoint[]) =>
            [
                ...renderResponse(series).querySelectorAll(
                    ".recharts-line-dots circle",
                ),
            ].filter(dot => dot.getAttribute("r") !== "0");
        const at = (i: number) => ({ ...SERIES[0], at: SERIES[i].at });
        const gap = { ...SERIES[2], at: SERIES[1].at };

        expect(dots([at(0)])).toHaveLength(1);
        expect(dots([at(0), gap, at(2), at(3)])).toHaveLength(1);
        expect(dots([at(0), at(1)])).toHaveLength(0);
    });

    it("says the same on hover as in the table, for a whole day", () => {
        const { series } = seedHealth();
        const container = renderResponse([...series]);

        expect(tips(container, series.length)).toEqual(
            tableRows(/^Average response time by time of day/).map(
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

    it("turns only the bars past the limit red", () => {
        const fills = [
            ...renderErrors().querySelectorAll(".recharts-bar-rectangle path"),
        ].map(bar => bar.getAttribute("fill"));

        // AC-4. 0.5%, 2%, 1.25% and 0%, with no bar for the missing one.
        expect(fills.filter(fill => fill === "var(--meter-danger)")).toEqual([
            "var(--meter-danger)",
        ]);
        expect(fills[1]).toBe("var(--meter-danger)");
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

it("keeps the hidden tables from stretching the page", () => {
    // `sr-only` on a table does not limit its height, so a day of readings once
    // left thousands of blank pixels below the page. jsdom has no layout, so
    // this checks the wrapper that fixed it.
    renderResponse();
    renderErrors();
    for (const table of screen.getAllByRole("table")) {
        expect(table).not.toHaveClass("sr-only");
        expect(table.parentElement).toHaveClass("sr-only");
    }
});
