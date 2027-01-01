import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { HomeScreen } from "@/features/dashboard/components/HomeScreen";
import type {
    PlatformDashboard,
    PlatformTenant,
    TenantOverviewRow,
} from "@/features/dashboard/types";
import { setSession } from "@/lib/api/session";
import type { Page } from "@/lib/api/types";
import { apiUrl } from "@/lib/api/url";
import { TestProviders } from "@/lib/test/TestProviders";
import {
    PLATFORM_DASHBOARD_STUB,
    TENANT_OVERVIEW_STUB,
} from "@/mocks/fixtures/platformDashboard";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { mockTenantId } from "@/mocks/fixtures/tenants";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";

// covers: the Super Admin dashboard on `GET /sys/dashboard` and
// `GET /sys/dashboard/tenants` (no spec yet), Figma 4604:119033 (filled) and
// 4604:118917 (empty). The mock groups answer unless a test says otherwise.

const DASHBOARD_URL = apiUrl("/api/v1/admin/sys/dashboard");
const TENANTS_URL = `${DASHBOARD_URL}/tenants`;

const COUNTS = {
    total: 128,
    active: 96,
    inactive: 20,
    suspended: 12,
    deactivated: 0,
};
const dashboard: PlatformDashboard = {
    ...PLATFORM_DASHBOARD_STUB,
    tenants: COUNTS,
};
const emptyDashboard: PlatformDashboard = {
    ...dashboard,
    tenants: { ...COUNTS, total: 0, active: 0, inactive: 0, suspended: 0 },
    patientsWithoutVisitToday: 0,
    carersOnShift: 0,
    carersOffShift: 0,
    onShiftPercent: null,
    expiringSoon: [],
};

const answerDashboard = (body: object) =>
    server.use(http.get(DASHBOARD_URL, () => HttpResponse.json(body)));
const answerTenants = (items: TenantOverviewRow[]) =>
    server.use(
        http.get(TENANTS_URL, () =>
            HttpResponse.json({
                items,
                page: 0,
                size: 5,
                totalItems: items.length,
                totalPages: items.length > 0 ? 1 : 0,
            } satisfies Page<TenantOverviewRow>),
        ),
    );
const fail = (status: number, error: string) => () =>
    HttpResponse.json({ error, message: "It broke." }, { status });

let requests: URL[] = [];
const searches = (url: string) =>
    requests
        .filter(({ origin, pathname }) => origin + pathname === url)
        .map(({ search }) => search);

beforeEach(() => {
    requests = [];
    server.events.on("request:start", ({ request }) => {
        requests.push(new URL(request.url));
    });
});

afterEach(() => {
    server.events.removeAllListeners();
    vi.useRealTimers();
});

async function renderHome(email = "platform@careconnect.test", search = "") {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser(email)));
    render(
        <NuqsTestingAdapter searchParams={search} hasMemory>
            <TestProviders store={store}>
                <HomeScreen />
            </TestProviders>
        </NuqsTestingAdapter>,
    );
}

const region = (name: string) => screen.getByRole("region", { name });
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const table = () => screen.getByRole("table", { name: "Tenant overview" });

describe("Super Admin dashboard", () => {
    it("shows loading first, then every section from the API", async () => {
        answerDashboard(dashboard);
        await renderHome();
        expect(
            screen.getByRole("heading", { level: 1, name: "Dashboard" }),
        ).toBeInTheDocument();
        expect(figure("Total tenants")).toHaveTextContent("Loading");

        await waitFor(() =>
            expect(figure("Total tenants")).toHaveTextContent("128"),
        );
        expect(figure("Active tenants")).toHaveTextContent("96");
        expect(figure("Inactive tenants")).toHaveTextContent("20");
        expect(figure("Suspended tenants")).toHaveTextContent("12");
        expect(figure("Patients with no visit today")).toHaveTextContent("4");

        const alerts = region("Subscription Expiry Alerts");
        expect(within(alerts).getAllByRole("listitem")).toHaveLength(3);
        expect(alerts).toHaveTextContent("2 days left");
        expect(alerts).toHaveTextContent("Renews 22 Dec 2026");

        const carers = region("Carers On shift vs Off shift");
        expect(carers).toHaveTextContent("38 Active Staff");
        expect(carers).toHaveTextContent("24 (63.2%)");
        expect(await screen.findByText("Page 1 of 10")).toBeInTheDocument();
    });

    // covers: spec 0021
    it("opens Subscription Renewals from the expiry alerts", async () => {
        await renderHome();
        expect(
            screen.getByRole("link", {
                // jsdom drops the space before the hidden words.
                name: /^View all\s*subscription renewals$/,
            }),
        ).toHaveAttribute("href", "/renewals");
    });

    it("shows both empty states when there are no tenants", async () => {
        answerDashboard(emptyDashboard);
        answerTenants([]);
        await renderHome();

        expect(
            await screen.findByText("No subscription expiry alerts"),
        ).toBeInTheDocument();
        expect(await screen.findByText("No tenants yet")).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Provision Tenant" }),
        ).toHaveAttribute("href", "/tenants/new");
        expect(screen.getAllByText("0 (0%)")).toHaveLength(2);
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    });

    it("hides what an admin may not follow, and does not ask for plans", async () => {
        answerTenants([]);
        await renderHome("viewer@careconnect.test");
        await screen.findByText("No tenants yet");

        for (const name of [/view all/i, "Provision Tenant"])
            expect(
                screen.queryByRole("link", { name }),
            ).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Filters" }),
        ).not.toBeInTheDocument();
        expect(searches(apiUrl("/api/v1/admin/sys/plans"))).toEqual([]);
    });

    it("shows unknown, never 0, when the tenant counts are left out", async () => {
        answerDashboard({ ...dashboard, tenants: undefined });
        await renderHome();
        await waitFor(() =>
            expect(figure("Total tenants")).toHaveTextContent("Not available"),
        );
    });
});

describe("when a call fails", () => {
    it("keeps the tenants when the figures fail, and retries them", async () => {
        server.use(http.get(DASHBOARD_URL, fail(500, "INTERNAL")));
        await renderHome();
        const panel = await screen.findByRole("region", {
            name: "Dashboard figures",
        });
        expect(await screen.findByText("Bright Care")).toBeInTheDocument();

        answerDashboard(dashboard);
        await userEvent.click(within(panel).getByRole("button"));
        await waitFor(() =>
            expect(figure("Total tenants")).toHaveTextContent("128"),
        );
    });

    it("keeps the figures when the tenants fail, and retries them", async () => {
        server.use(
            http.get(TENANTS_URL, fail(500, "INTERNAL"), { once: true }),
        );
        await renderHome();
        await userEvent.click(
            await screen.findByRole("button", { name: /try again|retry/i }),
        );
        expect(await screen.findByText("Bright Care")).toBeInTheDocument();
        expect(region("Subscription Expiry Alerts")).toBeInTheDocument();
    });

    it("shows access denied alone on a 403", async () => {
        server.use(http.get(DASHBOARD_URL, fail(403, "PERMISSION_DENIED")));
        await renderHome();
        expect(
            await screen.findByText("You don't have access to this."),
        ).toBeInTheDocument();
        expect(screen.queryByText("Tenant Overview")).not.toBeInTheDocument();
    });

    it("shows access denied in the table when only the tenants are refused", async () => {
        server.use(http.get(TENANTS_URL, fail(403, "PERMISSION_DENIED")));
        await renderHome();
        expect(
            await within(region("Tenant Overview")).findByText(
                "You don't have access to this.",
            ),
        ).toBeInTheDocument();
        expect(
            within(region("Tenant Overview")).queryByRole("button"),
        ).not.toBeInTheDocument();
        await waitFor(() =>
            expect(figure("Total tenants")).toHaveTextContent("50"),
        );
    });

    it("leaves out a row the backend sent without its tenant", async () => {
        const [first] = TENANT_OVERVIEW_STUB;
        answerTenants([
            { ...first, tenant: undefined } as unknown as TenantOverviewRow,
            first,
        ]);
        await renderHome();
        await screen.findByRole("link", { name: /Lagos HomeCare/ });
        // The header row and the one good row.
        expect(within(table()).getAllByRole("row")).toHaveLength(2);
    });
});

describe("tenant table", () => {
    it("asks the API for each tab, plan and page, counting pages from 0", async () => {
        const user = userEvent.setup();
        await renderHome();
        await screen.findByText("Bright Care");

        await user.click(screen.getByRole("button", { name: "Next" }));
        expect(await screen.findByText("Page 2 of 10")).toBeInTheDocument();
        await waitFor(() =>
            expect(screen.queryByText("Bright Care")).not.toBeInTheDocument(),
        );

        await user.click(screen.getByRole("tab", { name: "Suspended" }));
        expect(
            await within(table()).findByText("HavenCare Services"),
        ).toBeInTheDocument();
        await waitFor(() =>
            expect(
                within(table()).queryByText("Active"),
            ).not.toBeInTheDocument(),
        );

        await user.click(screen.getByRole("button", { name: "Filters" }));
        await user.click(await screen.findByRole("combobox", { name: "Plan" }));
        await user.click(
            await screen.findByRole("option", { name: "Starter" }),
        );
        await user.click(screen.getByRole("button", { name: "Apply" }));
        await waitFor(() =>
            expect(searches(TENANTS_URL)).toEqual([
                "?page=0&size=5",
                "?page=1&size=5",
                "?status=SUSPENDED&page=0&size=5",
                "?status=SUSPENDED&plan=STARTER&page=0&size=5",
            ]),
        );
    });

    it("moves a page past the end back to the last page", async () => {
        await renderHome(undefined, "?tenants_page=99");
        expect(await screen.findByText("Page 10 of 10")).toBeInTheDocument();
    });

    it("offers to clear the tab, not to provision, when a tab has no tenants", async () => {
        answerTenants([]);
        await renderHome(undefined, "?tenants_tab=suspended");
        expect(
            await screen.findByRole("button", { name: /clear/i }),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("link", { name: "Provision Tenant" }),
        ).not.toBeInTheDocument();
    });

    it("links a row to its tenant, only for an admin who may open it", async () => {
        await renderHome();
        expect(
            await screen.findByRole("link", { name: /Bright Care/ }),
        ).toHaveAttribute("href", `/tenants/${mockTenantId(1002)}`);
    });

    it("leaves rows unlinked without Read on Tenant Management", async () => {
        await renderHome("viewer@careconnect.test");
        expect(await screen.findByText("Bright Care")).toBeInTheDocument();
        expect(
            screen.queryByRole("link", { name: /Bright Care/ }),
        ).not.toBeInTheDocument();
    });

    it("reads a missing plan, renewal and activity as not available", async () => {
        const [first] = TENANT_OVERVIEW_STUB;
        answerTenants([
            {
                ...first,
                tenant: { ...first.tenant, planName: null, renewalDate: null },
                lastActivityAt: null,
            },
        ]);
        await renderHome();
        await screen.findByRole("link", { name: /Lagos HomeCare/ });

        const cells = within(table()).getAllByRole("cell");
        // Plan, Renewal and Last Activity.
        for (const index of [2, 6, 7])
            expect(cells[index]).toHaveTextContent("Not available");
        expect(within(table()).getAllByText("Not available")).toHaveLength(3);
    });
});

describe("refreshing", () => {
    it("polls both calls as often as the API says", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        answerDashboard({ ...dashboard, refreshMinutes: 2 });
        await renderHome();
        await waitFor(() =>
            expect(figure("Total tenants")).toHaveTextContent("128"),
        );
        await screen.findByText("Bright Care");
        const calls = () => [
            searches(DASHBOARD_URL).length,
            searches(TENANTS_URL).length,
        ];

        await act(() => vi.advanceTimersByTimeAsync(60_000));
        expect(calls()).toEqual([1, 1]);

        getMockStore().tenants[0].tenant.name = "Renamed Care";
        await act(() => vi.advanceTimersByTimeAsync(61_000));
        expect(calls()).toEqual([2, 2]);
        expect(await screen.findByText("Renamed Care")).toBeInTheDocument();
    });

    it("keeps the figures and the rows when a refresh fails", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        answerDashboard(dashboard);
        await renderHome();
        await screen.findByText("Bright Care");
        await waitFor(() =>
            expect(figure("Total tenants")).toHaveTextContent("128"),
        );

        server.use(
            http.get(DASHBOARD_URL, fail(500, "INTERNAL")),
            http.get(TENANTS_URL, fail(500, "INTERNAL")),
        );
        await act(() => vi.advanceTimersByTimeAsync(5 * 60_000 + 1000));
        await waitFor(() => expect(searches(TENANTS_URL)).toHaveLength(2));
        await act(() => vi.advanceTimersByTimeAsync(1000));

        expect(screen.getByText("Bright Care")).toBeInTheDocument();
        expect(figure("Total tenants")).toHaveTextContent("128");
        expect(
            screen.queryByRole("button", { name: /try again|retry/i }),
        ).not.toBeInTheDocument();
    });

    it("stops asking once refused", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        server.use(http.get(DASHBOARD_URL, fail(403, "PERMISSION_DENIED")));
        await renderHome();
        await screen.findByText("You don't have access to this.");
        const before = requests.length;

        await act(() => vi.advanceTimersByTimeAsync(11 * 60_000));
        expect(requests).toHaveLength(before);
        expect(
            screen.getByText("You don't have access to this."),
        ).toBeInTheDocument();
    });

    it("keeps the same table while the figures are retried", async () => {
        server.use(http.get(DASHBOARD_URL, fail(500, "INTERNAL")));
        await renderHome();
        const panel = await screen.findByRole("region", {
            name: "Dashboard figures",
        });
        await screen.findByText("Bright Care");
        const before = table();

        answerDashboard(dashboard);
        await userEvent.click(within(panel).getByRole("button"));
        await waitFor(() =>
            expect(figure("Total tenants")).toHaveTextContent("128"),
        );
        expect(table()).toBe(before);
    });
});

describe("expiry alerts", () => {
    async function renderAlerts(...fields: object[]) {
        answerDashboard({
            ...dashboard,
            expiringSoon: fields.map((field, index) => ({
                ...PLATFORM_DASHBOARD_STUB.expiringSoon[0],
                id: `tenant-${index}`,
                ...field,
            })),
        });
        await renderHome();
        return within(region("Subscription Expiry Alerts")).findAllByRole(
            "listitem",
        );
    }

    it.each([
        [-1, "Expired", "danger"],
        [0, "Expires today", "danger"],
        [1, "1 day left", "danger"],
        [7, "7 days left", "danger"],
        [8, "8 days left", "warning"],
    ])("reads %i days as %s in the %s tone", async (daysLeft, text, tone) => {
        const [alert] = await renderAlerts({ daysLeft });
        expect(within(alert).getByText(text)).toHaveAttribute(
            "data-tone",
            tone,
        );
    });

    it("shows the three nearest, whatever order the API sends", async () => {
        const alerts = await renderAlerts(
            ...[null, 20, 3, 9, 1].map(daysLeft => ({ daysLeft })),
        );
        expect(
            alerts.map(
                alert => alert.textContent?.match(/\d+ days? left/)?.[0],
            ),
        ).toEqual(["1 day left", "3 days left", "9 days left"]);
    });

    it.each([null, undefined])(
        "leaves out what the backend sends as %s",
        async gone => {
            const [alert] = await renderAlerts({
                daysLeft: gone,
                planName: gone,
                monthlyFee: gone,
                renewalDate: gone,
            } satisfies { [K in keyof PlatformTenant]?: unknown });
            expect(alert).toHaveTextContent(/^HavenCare ServicesTen-1003$/);
        },
    );
});
