import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { DASHBOARD_REFETCH_MS } from "@/features/dashboard/api/dashboardQueries";
import type {
    ActiveVisitRow,
    DashboardOverview,
} from "@/features/dashboard/types";
import type { Page } from "@/lib/api/types";
import { apiUrl } from "@/lib/api/url";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";

import { HomeScreen } from "./HomeScreen";

// covers: the tenant dashboard on `GET /tenant/dashboard` and
// `GET /tenant/dashboard/active-visits` (no spec yet). The dashboard has no
// mock group, so each test gives its own responses.

const OVERVIEW_URL = apiUrl("/api/v1/admin/tenant/dashboard");
const VISITS_URL = `${OVERVIEW_URL}/active-visits`;

const overview: DashboardOverview = {
    activeVisits: 14,
    visitsCompletedToday: 65,
    actualVisitsToday: 83,
    scheduledVisitsToday: 96,
    incidentsRaisedToday: 3,
    patientsNotVisitedToday: 4,
    visitCap: {
        planTier: "Enterprise",
        used: 1200,
        cap: 1500,
        remaining: 300,
        utilisationPercent: 80,
        cycleStart: "2026-12-01",
        cycleEnd: "2026-12-31",
    },
    carers: { activeStaff: 38, onShift: 24, offShift: 14 },
    generatedAt: "2026-12-30T09:00:00Z",
};

const visit = (n: number): ActiveVisitRow => ({
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    visitRef: `VIS-${n}`,
    patientId: null,
    patientName: `Patient ${n}`,
    patientCode: `PC-${n}`,
    serviceType: null,
    scheduledStart: "2026-12-30T08:00:00Z",
    scheduledEnd: "2026-12-30T09:00:00Z",
    scheduledMinutes: 60,
    actualMinutes: null,
    carer: { id: "carer", name: "Test Carer", avatarUrl: null },
    status: "ACTIVE",
});
const visits = Array.from({ length: 14 }, (_, index) => visit(index + 1));

function pageOf(rows: ActiveVisitRow[], request: Request) {
    const params = new URL(request.url).searchParams;
    const page = Number(params.get("page"));
    const size = Number(params.get("size"));
    const body: Page<ActiveVisitRow> = {
        items: rows.slice(page * size, (page + 1) * size),
        page,
        size,
        totalItems: rows.length,
        totalPages: Math.ceil(rows.length / size),
    };
    return HttpResponse.json(body);
}

function answer(
    body: DashboardOverview = overview,
    rows: ActiveVisitRow[] = visits,
) {
    server.use(
        http.get(OVERVIEW_URL, () => HttpResponse.json(body)),
        http.get(VISITS_URL, ({ request }) => pageOf(rows, request)),
    );
}

let requests: URL[] = [];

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

function renderHome(email = "admin@tenant.com", search = "") {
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

const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;

const region = (name: string) => screen.getByRole("region", { name });

describe("dashboard figures", () => {
    it("shows skeletons first, then the figures from the API", async () => {
        answer();
        renderHome();
        expect(figure("Active visits")).toHaveTextContent("Loading");

        await waitFor(() =>
            expect(figure("Active visits")).toHaveTextContent("14"),
        );
        expect(figure("Visits completed")).toHaveTextContent("65");
        expect(figure("Scheduled vs Actual")).toHaveTextContent("83 of 96");
        expect(figure("Incidents raised")).toHaveTextContent("3");
        expect(figure("Patients with no visit today")).toHaveTextContent("4");
        expect(screen.getByText("14 Active Visits")).toBeInTheDocument();
    });

    it("shows the visit cap and the carer shifts", async () => {
        answer();
        renderHome();
        await screen.findByLabelText("Visit cap usage");

        const cap = region("Subscription Visit Cap Utilization");
        expect(cap).toHaveTextContent("for Bright Care.");
        expect(cap).toHaveTextContent("Used1,200");
        expect(cap).toHaveTextContent("Remaining300");
        expect(cap).toHaveTextContent("80%");
        expect(cap).toHaveTextContent("1 Dec 2026 – 31 Dec 2026");
        expect(cap).toHaveTextContent("Enterprise (1,500 Monthly Visits)");

        const carers = region("Carers On shift vs Off shift");
        expect(carers).toHaveTextContent("38 Active Staff");
        expect(carers).toHaveTextContent("24 (63.2%)");
        expect(carers).toHaveTextContent("14 (36.8%)");
    });

    it("draws no share when the plan has no monthly cap", async () => {
        answer({
            ...overview,
            visitCap: {
                ...overview.visitCap!,
                cap: null,
                remaining: null,
                utilisationPercent: null,
            },
        });
        renderHome();

        expect(await screen.findByText("No cap set")).toBeInTheDocument();
        expect(figure("Visits used")).toHaveTextContent("1,200");
        expect(
            screen.queryByLabelText("Visit cap usage"),
        ).not.toBeInTheDocument();
        expect(screen.queryByText("Utilization")).not.toBeInTheDocument();
    });

    it("copes with a visit cap and carers the backend left out", async () => {
        answer({ ...overview, visitCap: null, carers: null });
        renderHome();
        expect(await screen.findAllByText("Not available")).toHaveLength(2);
    });

    it("keeps the visit table when the figures fail, and retries them", async () => {
        answer();
        server.use(
            http.get(
                OVERVIEW_URL,
                () =>
                    HttpResponse.json(
                        { error: "INTERNAL", message: "It broke." },
                        { status: 500 },
                    ),
                { once: true },
            ),
        );
        renderHome();

        const panel = await screen.findByRole("region", {
            name: "Dashboard figures",
        });
        expect(panel).toHaveTextContent("It broke.");
        expect(await screen.findByText("Patient 1")).toBeInTheDocument();

        await userEvent.click(within(panel).getByRole("button"));
        await waitFor(() =>
            expect(figure("Active visits")).toHaveTextContent("14"),
        );
    });
});

describe("active visits table", () => {
    it("asks the API for six rows a page, counting pages from 0", async () => {
        answer();
        renderHome();
        expect(await screen.findByText("Patient 1")).toBeInTheDocument();
        const table = screen.getByRole("table", { name: "Active visits" });
        // header row plus six visits
        expect(within(table).getAllByRole("row")).toHaveLength(7);

        await userEvent.click(screen.getByRole("button", { name: /Next/ }));
        expect(await screen.findByText("Patient 7")).toBeInTheDocument();
        expect(screen.queryByText("Patient 1")).not.toBeInTheDocument();

        const pages = requests
            .filter(url => url.href.startsWith(VISITS_URL))
            .map(url => url.search);
        expect(pages).toEqual(["?page=0&size=6", "?page=1&size=6"]);
    });

    it("moves a page past the end back to the last page", async () => {
        answer();
        renderHome(undefined, "?visits_page=99");
        expect(await screen.findByText("Patient 14")).toBeInTheDocument();
        expect(screen.getByText("Page 3 of 3")).toBeInTheDocument();
    });

    it("shows dashes for values the backend sent as null", async () => {
        answer(overview, [
            {
                ...visit(1),
                visitRef: null,
                patientName: null,
                patientCode: null,
                scheduledStart: null,
                scheduledEnd: null,
                carer: null,
            },
        ]);
        renderHome();
        expect(await screen.findByText("Unnamed patient")).toBeInTheDocument();
        expect(screen.getByText("Not checked out yet")).toBeInTheDocument();
        // visit id, date, scheduled time and carer
        expect(screen.getAllByText("Not recorded")).toHaveLength(4);
    });

    it("says so when no visit is active", async () => {
        answer({ ...overview, activeVisits: 0 }, []);
        renderHome();
        expect(await screen.findByText("No active visits")).toBeInTheDocument();
    });
});

describe("while the page stays open", () => {
    /** Lets the polling timer fire without waiting for it. */
    async function passOneRefresh() {
        await act(() => vi.advanceTimersByTimeAsync(DASHBOARD_REFETCH_MS));
    }

    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    it("refreshes the figures and the visits every 30 seconds", async () => {
        expect(DASHBOARD_REFETCH_MS).toBe(30_000);
        answer();
        renderHome();
        await screen.findByText("Patient 1");
        await screen.findByText("14 Active Visits");

        answer({ ...overview, activeVisits: 1 }, [visit(99)]);
        await passOneRefresh();

        expect(await screen.findByText("Patient 99")).toBeInTheDocument();
        expect(await screen.findByText("1 Active Visit")).toBeInTheDocument();
        expect(screen.queryByText("Patient 1")).not.toBeInTheDocument();
    });

    it("keeps the figures and the visits when a refresh fails", async () => {
        answer();
        renderHome();
        await screen.findByText("Patient 1");
        await screen.findByText("14 Active Visits");

        const broken = () =>
            HttpResponse.json(
                { error: "INTERNAL", message: "It broke." },
                { status: 500 },
            );
        server.use(
            http.get(OVERVIEW_URL, broken),
            http.get(VISITS_URL, broken),
        );
        const visitCalls = () =>
            requests.filter(url => url.href.startsWith(VISITS_URL)).length;
        const before = visitCalls();
        await passOneRefresh();
        await waitFor(() => expect(visitCalls()).toBeGreaterThan(before));
        await act(() => vi.advanceTimersByTimeAsync(1000));

        expect(screen.getByText("Patient 1")).toBeInTheDocument();
        expect(screen.getByText("14 Active Visits")).toBeInTheDocument();

        answer(overview, [visit(99)]);
        await passOneRefresh();
        expect(await screen.findByText("Patient 99")).toBeInTheDocument();
    });

    it("removes the visits when only they are refused", async () => {
        answer();
        renderHome();
        await screen.findByText("Patient 1");

        server.use(
            http.get(VISITS_URL, () =>
                HttpResponse.json(
                    { error: "PERMISSION_DENIED", message: "Not allowed." },
                    { status: 403 },
                ),
            ),
        );
        await passOneRefresh();
        await waitFor(() =>
            expect(screen.queryByText("Patient 1")).not.toBeInTheDocument(),
        );
    });

    it("replaces everything with access denied when the server starts answering 403", async () => {
        answer();
        renderHome();
        await screen.findByText("Patient 1");
        await screen.findByText("14 Active Visits");

        const denied = () =>
            HttpResponse.json(
                { error: "PERMISSION_DENIED", message: "Not allowed." },
                { status: 403 },
            );
        server.use(
            http.get(OVERVIEW_URL, denied),
            http.get(VISITS_URL, denied),
        );
        await passOneRefresh();

        expect(
            await screen.findByText("You don't have access to this."),
        ).toBeInTheDocument();
        expect(screen.queryByText("Patient 1")).not.toBeInTheDocument();
        // The figures must go too: the admin may no longer read them.
        expect(screen.queryByText("1,200")).not.toBeInTheDocument();
    });
});

describe("who sees the dashboard", () => {
    it("calls nothing for a tenant role without Read on Dashboard", () => {
        renderHome("kyc@careconnect.test");
        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Operational Dashboard",
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByText("You don't have access to this."),
        ).toBeInTheDocument();
        expect(requests).toEqual([]);
    });

    it("shows a platform admin their own dashboard, without the tenant calls", async () => {
        renderHome("platform@careconnect.test");
        expect(
            screen.getByRole("heading", { level: 1, name: "Dashboard" }),
        ).toBeInTheDocument();
        expect(region("Tenant Overview")).toBeInTheDocument();
        await waitFor(() =>
            expect(requests.map(({ pathname }) => pathname)).toContainEqual(
                expect.stringMatching(/\/sys\/dashboard$/),
            ),
        );
        expect(
            requests.filter(url => url.href.startsWith(OVERVIEW_URL)),
        ).toEqual([]);
    });
});
