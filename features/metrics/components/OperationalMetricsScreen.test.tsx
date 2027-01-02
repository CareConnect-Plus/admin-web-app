import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OperationalMetrics } from "@/features/metrics/types";
import {
    button,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { downloadBlob } from "@/lib/csv";
import { moduleApi } from "@/lib/test/moduleApi";
import { mockEmptyMetrics, mockMetrics } from "@/mocks/fixtures/metrics";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";

import { OperationalMetricsScreen } from "./OperationalMetricsScreen";

// covers: spec 0023 AC-1 to AC-8 and AC-10 to AC-13, on `/sys/metrics`. Figma
// 4604:119344 and 4604:119222

vi.mock("@/lib/csv", async importOriginal => ({
    ...(await importOriginal<typeof import("@/lib/csv")>()),
    downloadBlob: vi.fn(),
}));
const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const { failWith, loseAnswer, recordReads } = moduleApi("/metrics", "sys");
const SUPER_ADMIN = "platform@careconnect.test";
/** Platform portal, and only reads Platform Monitoring. */
const READER = "access@careconnect.test";
const DECEMBER = { from: "2026-12-01", to: "2026-12-30" };
const THIS_MONTH = "?from=2026-12-01&to=2026-12-30";
/** A failed read is tried again after a second. */
const AFTER_RETRY = { timeout: 4000 };
const MINUTE = 60_000;
const FAILED = "We could not load the operational metrics";
const REFUSED = "You don't have access to this.";

const start = (search = "") =>
    renderPatients(<OperationalMetricsScreen />, {
        email: SUPER_ADMIN,
        search,
    });
async function open(search = "") {
    const user = await start(search);
    await screen.findByText("Total active patients");
    return user;
}
/** Every read answers with this report from now on. */
const answerWith = (report: Partial<OperationalMetrics>) =>
    server.use(
        http.get("*/api/v1/admin/sys/metrics", () => HttpResponse.json(report)),
    );
/** The server answers nothing until the returned function is called. */
function holdReads(path = "") {
    let release = () => {};
    const held = new Promise<void>(resolve => (release = resolve));
    server.use(
        http.get(`*/api/v1/admin/sys/metrics${path}`, async () => {
            await held;
        }),
    );
    return release;
}
/** The tab becomes visible again, which reads again. */
const comeBack = () =>
    act(async () => {
        window.dispatchEvent(new Event("visibilitychange"));
        document.dispatchEvent(new Event("visibilitychange"));
    });

const card = (label: string) => screen.getByText(label).parentElement!;
const panel = (name: string) => within(screen.getByRole("region", { name }));
const noFigures = () =>
    expect(screen.queryByText("Total active patients")).toBeNull();

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-30T09:00Z") });
});
afterEach(() => {
    server.events.removeAllListeners();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe("the figures", () => {
    it("opens on this month with the API's figures", async () => {
        const reads = recordReads();
        await open();

        expect(reads).toEqual([THIS_MONTH]);
        expect(button("Monthly")).toHaveAttribute("aria-pressed", "true");
        expect(card("Total active patients")).toHaveTextContent(
            "14,820+6.4%vs previous 30 days",
        );
        expect(card("New tenants added")).toHaveTextContent(
            "+9+2vs previous 30 days",
        );
        expect(card("Average visits per tenant")).toHaveTextContent(
            "444+3.8%vs previous 30 daysMean utilization across 96 active orgs",
        );
        expect(
            screen.getByText("Monthly completed care visits (December 2026)"),
        ).toBeInTheDocument();
        expect(screen.getByText("Updated 10:00")).toBeInTheDocument();
    });

    it("never compares active users, even if the API sends a change", async () => {
        answerWith({
            ...mockMetrics(DECEMBER),
            activeUsers: { value: 40, previous: 0, changePercent: 100 },
        });
        await open();

        expect(card("Platform active users")).toHaveTextContent(
            /^Platform active users40\D*No earlier figurevs previous 30 daysApp users who last signed in during this period$/,
        );
    });

    it("gives every bar's value to screen readers", async () => {
        await open();

        const rows = panel("Visits Completed Trend").getAllByRole("row");
        expect(rows).toHaveLength(5);
        expect(rows[1]).toHaveTextContent(
            "Week 11 Dec 2026 to 7 Dec 20261,235",
        );
    });

    it("shows the tenant mix and the adoption of each plan", async () => {
        await open();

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

    it("shows zeros and an empty state in each panel with no data", async () => {
        answerWith(mockEmptyMetrics(DECEMBER));
        await open();

        expect(card("Total active patients")).toHaveTextContent(
            /^Total active patients0/,
        );
        expect(card("New tenants added")).toHaveTextContent("00vs previous");
        expect(screen.getByText("No completed visits yet")).toBeInTheDocument();
        expect(
            screen.getByText("Not enough tenant data yet"),
        ).toBeInTheDocument();
        expect(
            screen.getByText("No feature adoption data yet"),
        ).toBeInTheDocument();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
    });

    it("shows a dash, never a 0, for what the API leaves out", async () => {
        // Missing, not null: the contract allows both.
        answerWith({
            ...DECEMBER,
            trend: [],
            adoption: [],
            activeCarers: { value: 90, previous: 100, changePercent: -10 },
        });
        await open();

        expect(screen.getAllByText("Not available")).toHaveLength(5);
        expect(card("Total active carers")).toHaveTextContent("90−10%");
        expect(
            screen.getByText("Mean utilization across active orgs"),
        ).toBeInTheDocument();
    });
});

describe("the range", () => {
    it.each([
        ["Daily", "?from=2026-12-30&to=2026-12-30", "vs previous day"],
        ["Weekly", "?from=2026-12-24&to=2026-12-30", "vs previous 7 days"],
    ])("reads and compares %s", async (name, query, words) => {
        const user = await open();
        const reads = recordReads();
        await user.click(button(name));

        expect(await screen.findAllByText(words)).toHaveLength(6);
        expect(reads).toEqual([query]);
        expect(screen.getByText("Platform active users")).toBeInTheDocument();
    });

    it("starts Custom from the range on screen", async () => {
        const user = await open();
        await user.click(button("Custom"));

        expect(
            await screen.findByRole("button", {
                name: "Custom date range, 1 Dec 2026 to 30 Dec 2026. Change",
            }),
        ).toBeInTheDocument();
    });

    it("reads the new custom dates when they are picked", async () => {
        const user = await open("?range=custom&from=2026-12-01&to=2026-12-30");
        await user.click(button(/^Custom date range/));
        await user.click(
            await screen.findByRole("button", {
                name: /27.*December|December 27/,
            }),
        );
        await user.click(button(/28.*December|December 28/));

        expect(
            await screen.findByText(
                "Completed care visits (27 Dec 2026 to 28 Dec 2026)",
            ),
        ).toBeInTheDocument();
        // 1,519 visits on the 27th and 1,656 on the 28th.
        expect(card("Total visits completed")).toHaveTextContent("3,175");
    });

    it("opens a saved link on its custom range", async () => {
        await open("?range=custom&from=2026-12-01&to=2026-12-10");

        expect(button("Custom")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getAllByText("vs previous 10 days")).toHaveLength(6);
        // The header row and one bar a day.
        expect(
            panel("Visits Completed Trend").getAllByRole("row"),
        ).toHaveLength(11);
    });

    it("never asks for more than 2 years, or for broken dates", async () => {
        const reads = recordReads();
        await open("?range=custom&from=2020-01-01&to=2026-12-30");
        expect(reads).toEqual(["?from=2024-12-31&to=2026-12-30"]);
    });

    it("ignores a broken custom range in the URL", async () => {
        const reads = recordReads();
        await open("?range=custom&from=2026-13-45&to=2026-12-30");
        expect(reads).toEqual([THIS_MONTH]);
    });

    it("takes today from Lagos, which is ahead of UTC", async () => {
        vi.setSystemTime(new Date("2026-12-30T23:30Z"));
        const reads = recordReads();
        await open("?range=daily");
        expect(reads).toEqual(["?from=2026-12-31&to=2026-12-31"]);
    });

    it("moves on to the new day when the page stays open", async () => {
        vi.useFakeTimers({
            shouldAdvanceTime: true,
            toFake: ["setInterval", "clearInterval", "Date"],
            now: new Date("2026-12-30T22:59:00Z"),
        });
        await open("?range=daily");
        const reads = recordReads();
        await act(() => vi.advanceTimersByTimeAsync(2 * MINUTE));
        await waitFor(() =>
            expect(reads).toEqual(["?from=2026-12-31&to=2026-12-31"]),
        );
    });

    it("shows loading, not the old figures, while a new range loads", async () => {
        const user = await open();
        const release = holdReads();
        await user.click(button("Weekly"));

        expect(
            await screen.findByText("Loading operational metrics"),
        ).toBeInTheDocument();
        noFigures();
        expect(screen.queryByText(/^Updated/)).not.toBeInTheDocument();

        release();
        await settled();
        expect(screen.getAllByText("vs previous 7 days")).toHaveLength(6);
    });
});

describe("refreshing", () => {
    const fakeClock = () =>
        vi.useFakeTimers({
            shouldAdvanceTime: true,
            toFake: ["setInterval", "clearInterval", "Date"],
            now: new Date("2026-12-30T09:00Z"),
        });

    it("reads again every 5 minutes and moves the updated time on", async () => {
        fakeClock();
        await open();
        const reads = recordReads();

        await act(() => vi.advanceTimersByTimeAsync(4 * MINUTE));
        expect(reads).toEqual([]);
        await act(() => vi.advanceTimersByTimeAsync(MINUTE + 1000));
        await waitFor(() => expect(reads).toEqual([THIS_MONTH]));
        expect(await screen.findByText("Updated 10:05")).toBeInTheDocument();
    });

    it("waits while the tab is hidden, and reads on coming back", async () => {
        fakeClock();
        await open();
        const visible = vi
            .spyOn(document, "visibilityState", "get")
            .mockReturnValue("hidden");
        await comeBack();
        const reads = recordReads();
        await act(() => vi.advanceTimersByTimeAsync(11 * MINUTE));
        expect(reads).toEqual([]);

        visible.mockRestore();
        await comeBack();
        await waitFor(() => expect(reads).toHaveLength(1));
    });

    it("keeps the figures with a warning when a refresh fails, until Retry works", async () => {
        const user = await open();
        failWith("get", "", 503);
        await comeBack();

        expect(
            await screen.findByText(
                "This page could not refresh",
                {},
                AFTER_RETRY,
            ),
        ).toBeVisible();
        expect(
            screen.getByText(
                /What you see was last updated 30 Dec 2026, 10:00\./,
            ),
        ).toBeVisible();
        expect(card("Total active patients")).toHaveTextContent("14,820");

        server.resetHandlers();
        await user.click(button("Retry"));
        await waitFor(() =>
            expect(
                screen.queryByText("This page could not refresh"),
            ).toBeNull(),
        );
    });

    it("counts being offline as a failed refresh", async () => {
        await open();
        vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
        window.dispatchEvent(new Event("offline"));
        loseAnswer("get", "");
        await comeBack();

        expect(
            await screen.findByText(
                "This page could not refresh",
                {},
                AFTER_RETRY,
            ),
        ).toBeVisible();
        window.dispatchEvent(new Event("online"));
    });

    it("keeps the first error on screen during each new try", async () => {
        failWith("get", "", 503);
        const user = await start();
        expect(await screen.findByText(FAILED, {}, AFTER_RETRY)).toBeVisible();

        server.resetHandlers();
        const release = holdReads();
        await user.click(button("Retry"));
        expect(screen.getByText(FAILED)).toBeVisible();
        expect(button("Retry")).toHaveAttribute("aria-busy", "true");
        expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument();

        release();
        expect(
            await screen.findByText("Total active patients", {}, AFTER_RETRY),
        ).toBeVisible();
        await waitFor(() =>
            expect(screen.getByRole("heading", { level: 1 })).toHaveFocus(),
        );
    });
});

describe("access", () => {
    it("lets a platform admin with the right in, and no tenant admin", () => {
        const access = (email: string, portal: "PLATFORM" | "TENANT") =>
            resolveRouteAccess(
                "/metrics",
                stubAdminUser(email).permissions,
                portal,
            );
        expect(access(READER, "PLATFORM")).toBe("allow");
        expect(access("auditor@careconnect.test", "PLATFORM")).toBe("deny");
        expect(access(SUPER_ADMIN, "TENANT")).toBe("deny");
    });

    it("replaces everything when access is removed, and stops reading", async () => {
        await open();
        failWith("get", "", 403, "PERMISSION_DENIED");
        await comeBack();

        expect(await screen.findByText(REFUSED)).toBeVisible();
        noFigures();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        const reads = recordReads();
        await comeBack();
        expect(reads).toEqual([]);
    });

    it("checks the page again when the export is refused", async () => {
        const user = await open();
        failWith("get", "/export", 403, "PERMISSION_DENIED");
        failWith("get", "", 403, "PERMISSION_DENIED");
        await user.click(button("Export CSV"));

        expect(await screen.findByText(REFUSED)).toBeVisible();
        noFigures();
    });
});

describe("the export", () => {
    it("downloads the server's file for the range on screen", async () => {
        const user = await open("?range=weekly");
        const reads = recordReads();
        const release = holdReads("/export");
        await user.click(button("Export CSV"));
        await waitFor(() =>
            expect(button("Export CSV")).toHaveAttribute("aria-busy", "true"),
        );
        release();

        await waitFor(() => expect(downloadBlob).toHaveBeenCalledOnce());
        expect(reads).toEqual(["/export?from=2026-12-24&to=2026-12-30"]);
        const [name, file] = vi.mocked(downloadBlob).mock.calls[0];
        expect(name).toBe("operational-metrics-2026-12-24-to-2026-12-30.csv");
        expect(file.size).toBeGreaterThan(0);
        expect(notify.success).toHaveBeenCalledOnce();
    });

    it("says a failure, saves no file, and can be tried again", async () => {
        const user = await open();
        failWith("get", "/export", 500);
        await user.click(button("Export CSV"));
        await waitFor(() => expect(notify.error).toHaveBeenCalledOnce());
        expect(downloadBlob).not.toHaveBeenCalled();

        server.resetHandlers();
        await user.click(button("Export CSV"));
        await waitFor(() => expect(downloadBlob).toHaveBeenCalledOnce());
    });
});
