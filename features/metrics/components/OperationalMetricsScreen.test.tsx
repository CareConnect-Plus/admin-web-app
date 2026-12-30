import {
    cleanup,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    EMPTY_METRICS_STUB,
    operationalMetricsStub,
} from "@/features/metrics/stubs/metrics";
import type { OperationalMetrics } from "@/features/metrics/types";
import { downloadCsv, toCsv } from "@/lib/csv";

import { OperationalMetricsScreen } from "./OperationalMetricsScreen";

// covers: spec 0023 AC-2 to AC-8, Figma 4604:119344 and 4604:119222

vi.mock("@/lib/csv", async importOriginal => ({
    ...(await importOriginal<typeof import("@/lib/csv")>()),
    downloadCsv: vi.fn(),
}));

const DECEMBER = { from: "2026-12-01", to: "2026-12-30" };

function renderScreen(search = "", metrics?: OperationalMetrics) {
    render(
        <NuqsTestingAdapter searchParams={search} hasMemory>
            <OperationalMetricsScreen metrics={metrics} />
        </NuqsTestingAdapter>,
    );
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-30T09:00Z") });
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.useRealTimers();
});

const card = (label: string) => screen.getByText(label).parentElement!;
const panel = (name: string) => within(screen.getByRole("region", { name }));

describe("OperationalMetricsScreen", () => {
    it("opens on this month with the Figma's figures", () => {
        renderScreen();

        expect(screen.getByRole("button", { name: "Monthly" })).toHaveAttribute(
            "aria-pressed",
            "true",
        );
        expect(card("Total active patients")).toHaveTextContent(
            "14,820+6.4%vs last month",
        );
        expect(card("New tenants added")).toHaveTextContent(
            "+9+2vs last month",
        );
        expect(card("Average visits per tenant")).toHaveTextContent(
            "444+3.8%vs last monthMean utilization across 96 active orgs",
        );
        expect(
            screen.getByText("Monthly completed care visits (December 2026)"),
        ).toBeInTheDocument();
    });

    it("gives every bar's value to screen readers", () => {
        renderScreen();

        const rows = panel("Visits Completed Trend").getAllByRole("row");
        expect(rows).toHaveLength(5);
        expect(rows[1]).toHaveTextContent(
            "Week 11 Dec 2026 to 7 Dec 20261,235",
        );
    });

    it("shows the tenant mix and the adoption of each plan", () => {
        renderScreen();

        const mix = panel("Tenant Growth & Mix");
        expect(mix.getByText("96 orgs")).toBeInTheDocument();
        expect(mix.getAllByText("2 orgs")).toHaveLength(2);

        const row = screen.getByRole("row", { name: /^eMAR/ });
        expect(
            within(row)
                .getAllByRole("cell")
                .map(cell => cell.textContent),
        ).toEqual(["42%", "78%", "96%"]);
    });

    it("changes the figures and the wording with the range", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.click(screen.getByRole("button", { name: "Weekly" }));

        await screen.findByText("Platform WAU");
        expect(screen.getAllByText("vs last week")).toHaveLength(6);
        expect(
            screen.getByText(
                "Weekly completed care visits (24 Dec 2026 to 30 Dec 2026)",
            ),
        ).toBeInTheDocument();
    });

    it("starts Custom from the range on screen", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.click(screen.getByRole("button", { name: "Custom" }));

        expect(
            await screen.findByRole("button", {
                name: "Custom date range, 1 Dec 2026 to 30 Dec 2026. Change",
            }),
        ).toBeInTheDocument();
    });

    it("shows today's figures and wording for Daily", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.click(screen.getByRole("button", { name: "Daily" }));

        await screen.findByText("Platform DAU");
        expect(screen.getAllByText("vs yesterday")).toHaveLength(6);
        expect(
            screen.getByText("Daily completed care visits (30 Dec 2026)"),
        ).toBeInTheDocument();
        expect(card("Total visits completed")).toHaveTextContent("1,450");
        // The header row and today's bar.
        expect(
            panel("Visits Completed Trend").getAllByRole("row"),
        ).toHaveLength(2);
    });

    it("updates the figures when new custom dates are picked", async () => {
        const user = userEvent.setup();
        renderScreen("?range=custom&from=2026-12-01&to=2026-12-30");
        await user.click(
            screen.getByRole("button", { name: /^Custom date range/ }),
        );
        await user.click(
            await screen.findByRole("button", {
                name: /27.*December|December 27/,
            }),
        );
        await user.click(
            screen.getByRole("button", { name: /28.*December|December 28/ }),
        );

        expect(
            await screen.findByText(
                "Completed care visits (27 Dec 2026 to 28 Dec 2026)",
            ),
        ).toBeInTheDocument();
        // 1,519 visits on the 27th and 1,656 on the 28th.
        expect(card("Total visits completed")).toHaveTextContent("3,175");
    });

    it("opens a saved link on its custom range", () => {
        renderScreen("?range=custom&from=2026-12-01&to=2026-12-10");

        expect(screen.getByRole("button", { name: "Custom" })).toHaveAttribute(
            "aria-pressed",
            "true",
        );
        expect(
            screen.getByRole("button", {
                name: "Custom date range, 1 Dec 2026 to 10 Dec 2026. Change",
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Completed care visits (1 Dec 2026 to 10 Dec 2026)",
            ),
        ).toBeInTheDocument();
        // The header row and one bar a day.
        expect(
            panel("Visits Completed Trend").getAllByRole("row"),
        ).toHaveLength(11);
    });

    it("ignores a broken custom range in the URL", () => {
        renderScreen("?range=custom&from=2026-13-45&to=2026-12-30");
        expect(
            screen.getByRole("button", { name: /1 Dec 2026 to 30 Dec 2026/ }),
        ).toBeInTheDocument();
    });

    it("shows zeros and an empty state in each panel with no data", () => {
        renderScreen("", EMPTY_METRICS_STUB);

        expect(card("Total active patients")).toHaveTextContent(
            "00%vs last month",
        );
        expect(card("New tenants added")).toHaveTextContent("00vs last month");
        expect(screen.getByText("No completed visits yet")).toBeInTheDocument();
        expect(
            screen.getByText("Not enough tenant data yet"),
        ).toBeInTheDocument();
        expect(
            screen.getByText("No feature adoption data yet"),
        ).toBeInTheDocument();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
    });

    it("shows a dash when there is nothing before, and a fall in words", () => {
        const metrics = operationalMetricsStub("monthly", DECEMBER);
        renderScreen("", {
            ...metrics,
            activeUsers: { value: 40, previous: null, changePercent: null },
            activeCarers: { value: 90, previous: 100, changePercent: -10 },
            visitsCompleted: null,
        });

        expect(card("Platform MAU")).toHaveTextContent("No earlier figure");
        expect(card("Total active carers")).toHaveTextContent("90−10%");
        expect(card("Total visits completed")).toHaveTextContent(
            "Not available",
        );
    });

    it("exports the figures on screen", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.click(screen.getByRole("button", { name: "Export CSV" }));

        await waitFor(() => expect(downloadCsv).toHaveBeenCalledOnce());
        const [name, columns, rows] = vi.mocked(downloadCsv).mock.calls[0];
        expect(name).toBe("operational-metrics-2026-12-01-to-2026-12-30.csv");
        // 6 figures, 4 weeks, 4 states, and 3 features on 3 plans.
        expect(rows).toHaveLength(23);
        const csv = toCsv(columns, rows);
        expect(csv).toContain('"Total active patients","14820","\'+6.4%"');
        expect(csv).toContain('"LMS / Training, Starter Plan","55%"');
    });
});
