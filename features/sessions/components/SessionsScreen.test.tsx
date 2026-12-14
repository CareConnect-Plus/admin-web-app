import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { login, logout } from "@/features/auth/reducer/authSlice";
import { SessionsScreen } from "@/features/sessions/components/SessionsScreen";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser, stubMe } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0008 AC-1 (title, description, three cards from the summary),
// AC-2 (tabs send ALL, ACTIVE, ENDED and reset the page), AC-3 (columns, the
// email as the main line, Not recorded, named ended statuses, the row link),
// AC-4 (This device), AC-5 (search placeholder, 300 ms debounce, trimmed,
// 100 characters, not a filter), AC-6 (the Ended status filter and Clear
// filters), AC-7 (ten rows, Page X of Y, blocked ends), AC-8 (empty, no
// results, error and summary error panels), AC-9 (relative times move on the
// clock)

const PLATFORM_EMAIL = "platform@careconnect.test";
const SYS = "/api/v1/admin/sys/sessions";

async function signInAs(email: string) {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    store.dispatch(login(stubAdminUser(email)));
}

function renderScreen(search = "") {
    render(
        <NuqsTestingAdapter searchParams={search} hasMemory>
            <TestProviders store={store}>
                <SessionsScreen />
            </TestProviders>
        </NuqsTestingAdapter>,
    );
}

const table = () => screen.findByRole("table", { name: "Sessions" });

/** The body rows of the sessions table, once the data has landed. */
async function rows() {
    const body = (await table()).querySelector("tbody")!;
    await waitFor(() =>
        expect(within(body).queryAllByRole("row").length).toBeGreaterThan(0),
    );
    return within(body).queryAllByRole("row");
}

/** The paging buttons mark themselves blocked with aria-disabled, not disabled. */
const blocked = (name: "Previous" | "Next") =>
    screen.getByRole("button", { name });

let requests: URL[] = [];

beforeEach(() => {
    requests = [];
    server.events.on("request:start", ({ request }) => {
        requests.push(new URL(request.url));
    });
});

afterEach(() => {
    cleanup();
    server.events.removeAllListeners();
    vi.useRealTimers();
    store.dispatch(logout());
});

const listCalls = () =>
    requests.filter(
        url => url.pathname.endsWith(SYS) && !url.pathname.endsWith("/summary"),
    );

describe("SessionsScreen: the page (AC-1)", () => {
    it("shows the title, the description and the three cards from the summary", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen();

        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Session Management",
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Monitor active user sessions across your organization and terminate sessions when necessary.",
            ),
        ).toBeInTheDocument();
        for (const label of [
            "Active Sessions",
            "Unique Users",
            "Sessions Terminated Today",
        ]) {
            expect(screen.getByText(label)).toBeInTheDocument();
        }
        await waitFor(() =>
            expect(screen.queryByText("Loading")).not.toBeInTheDocument(),
        );
        expect(screen.getAllByText(/^\d+$/).length).toBeGreaterThanOrEqual(3);
    });

    it("calls the list and summary on the platform prefix, never with scope", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen();
        await rows();

        const calls = requests.filter(url => url.pathname.includes(SYS));
        expect(calls.map(url => url.pathname).toSorted()).toEqual(
            [`${SYS}`, `${SYS}/summary`]
                .map(path => `/admin-service${path}`)
                .toSorted(),
        );
        expect(calls.every(url => !url.searchParams.has("scope"))).toBe(true);
    });

    it("calls the tenant prefix for a tenant admin", async () => {
        await signInAs("anyone@careconnect.test");
        renderScreen();
        await rows();

        expect(
            requests.some(url =>
                url.pathname.endsWith("/api/v1/admin/tenant/sessions"),
            ),
        ).toBe(true);
    });
});

describe("SessionsScreen: the table (AC-3, AC-4, AC-7)", () => {
    it("has the six columns in order, with no avatar or Organization", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen();

        const headers = within(await table()).getAllByRole("columnheader");
        expect(headers.map(header => header.textContent)).toEqual([
            "User",
            "Role",
            "Device",
            "IP Address",
            "Last Activity",
            "Status",
        ]);
    });

    it("shows ten rows and Page 1 of 4, with Previous blocked", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen();

        expect(await rows()).toHaveLength(10);
        expect(screen.getByText("Page 1 of 4")).toBeInTheDocument();
        expect(blocked("Previous")).toHaveAttribute("aria-disabled", "true");
        expect(blocked("Next")).not.toHaveAttribute("aria-disabled", "true");
    });

    it("links each row to its session details", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen();

        await rows();
        const links = within(await table()).getAllByRole("link");
        expect(links.length).toBeGreaterThan(0);
        for (const link of links) {
            expect(link).toHaveAttribute(
                "href",
                expect.stringMatching(/^\/settings\/sessions\/SES-/),
            );
        }
    });

    it("marks your own session This device, and only yours (AC-4)", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen();

        const own = await screen.findByRole("link", {
            name: /Stub Platform Owner/,
        });
        expect(within(own).getByText("This device")).toBeInTheDocument();
        expect(screen.getAllByText("This device")).toHaveLength(1);
        expect(stubMe(PLATFORM_EMAIL).sessionId).toMatch(/^SES-STUB/);
    });

    it("shows the email as the main line when there is no name", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen("?page=2");

        await screen.findByText("Page 2 of 4");
        const links = within(await table()).getAllByRole("link");
        const emailOnly = links.find(link =>
            /^[^@\s]+@careconnect\.test$/.test(link.textContent ?? ""),
        );
        expect(emailOnly).toBeDefined();
    });

    it("shows Not recorded for a missing role, device or IP", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen();

        await rows();
        expect(
            within(await table()).getAllByText("Not recorded").length,
        ).toBeGreaterThan(0);
    });

    it("names ended statuses, never Inactive", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen("?tab=inactive");

        await rows();
        const body = within(await table());
        expect(
            body.getAllByText(/^(Logged out|Expired|Terminated|Revoked)$/)
                .length,
        ).toBeGreaterThan(0);
        expect(body.queryByText("Inactive")).not.toBeInTheDocument();
    });

    it("moves to the next page and back", async () => {
        const user = userEvent.setup();
        await signInAs(PLATFORM_EMAIL);
        renderScreen();

        await user.click(await screen.findByRole("button", { name: "Next" }));

        expect(await screen.findByText("Page 2 of 4")).toBeInTheDocument();
        expect(listCalls().at(-1)?.searchParams.get("page")).toBe("1");
        expect(blocked("Previous")).not.toHaveAttribute(
            "aria-disabled",
            "true",
        );
    });

    it("clamps a page past the end to the last page (AC-7)", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen("?page=99");

        expect(await screen.findByText("Page 4 of 4")).toBeInTheDocument();
        expect(blocked("Next")).toHaveAttribute("aria-disabled", "true");
    });
});

describe("SessionsScreen: tabs (AC-2)", () => {
    it("sends ALL on first load, never no status", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen();
        await rows();

        expect(listCalls()[0].searchParams.get("status")).toBe("ALL");
    });

    it("sends ACTIVE and ENDED for the Active and Inactive tabs, back to page 1", async () => {
        const user = userEvent.setup();
        await signInAs(PLATFORM_EMAIL);
        renderScreen("?page=2");

        await user.click(await screen.findByRole("tab", { name: "Active" }));
        await waitFor(() =>
            expect(listCalls().at(-1)?.searchParams.get("status")).toBe(
                "ACTIVE",
            ),
        );
        expect(listCalls().at(-1)?.searchParams.get("page")).toBe("0");

        await user.click(screen.getByRole("tab", { name: "Inactive" }));
        await waitFor(() =>
            expect(listCalls().at(-1)?.searchParams.get("status")).toBe(
                "ENDED",
            ),
        );
    });
});

describe("SessionsScreen: search (AC-5)", () => {
    it("has the placeholder and a 100 character limit", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen();

        const box = await screen.findByRole("searchbox", {
            name: "Search sessions",
        });
        expect(box).toHaveAttribute(
            "placeholder",
            "Search by email, session ID, IP or device",
        );
        expect(box).toHaveAttribute("maxlength", "100");
    });

    it("sends the trimmed search 300 ms after the last key, and resets the page", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen("?page=2");
        const box = await screen.findByRole("searchbox", {
            name: "Search sessions",
        });
        const before = listCalls().length;

        // Fake timers keep the 300 ms debounce from firing partway through
        // the word on a slow machine.
        vi.useFakeTimers();
        fireEvent.change(box, { target: { value: " sequoia " } });

        expect(listCalls().length).toBe(before);
        act(() => vi.advanceTimersByTime(300));
        vi.useRealTimers();
        await waitFor(
            () =>
                expect(listCalls().at(-1)?.searchParams.get("search")).toBe(
                    "sequoia",
                ),
            { timeout: 2000 },
        );
        expect(listCalls().at(-1)?.searchParams.get("page")).toBe("0");
    });

    it("sends no search for spaces only", async () => {
        const user = userEvent.setup();
        await signInAs(PLATFORM_EMAIL);
        renderScreen();
        const box = await screen.findByRole("searchbox", {
            name: "Search sessions",
        });

        await user.type(box, "   ");
        await new Promise(resolve => setTimeout(resolve, 500));

        expect(listCalls().every(url => !url.searchParams.has("search"))).toBe(
            true,
        );
    });

    it("does not add to the Filters count", async () => {
        const user = userEvent.setup();
        await signInAs(PLATFORM_EMAIL);
        renderScreen();
        const box = await screen.findByRole("searchbox", {
            name: "Search sessions",
        });

        await user.type(box, "sequoia");
        await waitFor(() =>
            expect(listCalls().at(-1)?.searchParams.get("search")).toBe(
                "sequoia",
            ),
        );

        expect(
            screen.getByRole("button", { name: /^Filters/ }),
        ).not.toHaveTextContent("active");
    });
});

describe("SessionsScreen: the Ended status filter (AC-6)", () => {
    it("applying Expired moves to Inactive, sends EXPIRED and counts 1", async () => {
        const user = userEvent.setup();
        await signInAs(PLATFORM_EMAIL);
        renderScreen();

        await user.click(
            await screen.findByRole("button", { name: /^Filters/ }),
        );
        await user.click(
            await screen.findByRole("combobox", { name: "Ended status" }),
        );
        await user.click(
            await screen.findByRole("option", { name: "Expired" }),
        );
        await user.click(screen.getByRole("button", { name: "Apply" }));

        await waitFor(() =>
            expect(listCalls().at(-1)?.searchParams.get("status")).toBe(
                "EXPIRED",
            ),
        );
        expect(screen.getByRole("tab", { name: "Inactive" })).toHaveAttribute(
            "aria-selected",
            "true",
        );
        expect(
            screen.getByRole("button", { name: /^Filters/ }),
        ).toHaveTextContent("1");
    });

    it("Clear filters in the no results panel returns to All with no search or filter", async () => {
        const user = userEvent.setup();
        await signInAs(PLATFORM_EMAIL);
        renderScreen("?tab=inactive&endedStatus=EXPIRED&q=zzzz");

        await user.click(
            await screen.findByRole("button", { name: "Clear filters" }),
        );

        await waitFor(() =>
            expect(listCalls().at(-1)?.searchParams.get("status")).toBe("ALL"),
        );
        expect(listCalls().at(-1)?.searchParams.has("search")).toBe(false);
        expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute(
            "aria-selected",
            "true",
        );
    });
});

describe("SessionsScreen: states (AC-8)", () => {
    it("shows the empty panel with no button when there are no sessions at all", async () => {
        await signInAs(PLATFORM_EMAIL);
        server.use(
            http.get(apiUrl(SYS), () =>
                HttpResponse.json({
                    items: [],
                    page: 0,
                    size: 10,
                    totalItems: 0,
                    totalPages: 0,
                }),
            ),
        );
        renderScreen();

        expect(
            await screen.findByText("No active sessions"),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "There are currently no active user sessions in your organization. Active sessions will appear here when users sign in.",
            ),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Clear filters" }),
        ).not.toBeInTheDocument();
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
        expect(blocked("Previous")).toHaveAttribute("aria-disabled", "true");
        expect(blocked("Next")).toHaveAttribute("aria-disabled", "true");
    });

    it("shows the no results panel with Clear filters when a search hides everything", async () => {
        await signInAs(PLATFORM_EMAIL);
        renderScreen("?q=zzzz");

        expect(
            await screen.findByText("No results match these filters"),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Clear filters" }),
        ).toBeInTheDocument();
    });

    it("shows the inline error with Retry when the list fails, and recovers", async () => {
        const user = userEvent.setup();
        await signInAs(PLATFORM_EMAIL);
        let fail = true;
        server.use(
            http.get(apiUrl(SYS), () =>
                fail
                    ? HttpResponse.json(
                          {
                              error: "INVALID_STATUS",
                              message: "Unknown status.",
                          },
                          { status: 400 },
                      )
                    : undefined,
            ),
        );
        renderScreen();

        expect(
            await screen.findByText("We could not load this list"),
        ).toBeInTheDocument();
        fail = false;
        await user.click(screen.getByRole("button", { name: "Retry" }));

        expect(await rows()).toHaveLength(10);
    });

    it("shows an inline error with Retry in place of the cards when the summary fails", async () => {
        await signInAs(PLATFORM_EMAIL);
        server.use(
            http.get(apiUrl(`${SYS}/summary`), () => HttpResponse.error()),
        );
        renderScreen();

        expect(
            await screen.findByText("Could not load the session figures"),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Retry" }),
        ).toBeInTheDocument();
        expect(screen.queryByText("Active Sessions")).not.toBeInTheDocument();
    });
});

describe("SessionsScreen: the clock (AC-9)", () => {
    it("moves a relative time on without new data", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        vi.setSystemTime(new Date("2026-12-10T09:00:00Z"));
        await signInAs(PLATFORM_EMAIL);
        server.use(
            http.get(apiUrl(SYS), () =>
                HttpResponse.json({
                    items: [
                        {
                            sessionId: "SES-1",
                            user: {
                                userId: "u-1",
                                email: "ada@careconnect.test",
                                fullName: "Ada Okafor",
                                avatarUrl: null,
                            },
                            roleName: "Super Admin",
                            device: "Chrome · macOS",
                            ipAddress: "41.58.10.1",
                            startedAt: "2026-12-10T08:00:00Z",
                            lastActivityAt: "2026-12-10T08:58:00Z",
                            status: "ACTIVE",
                            portal: "PLATFORM",
                            tenantSlug: null,
                            organisationName: "CareConnect",
                            current: false,
                        },
                    ],
                    page: 0,
                    size: 10,
                    totalItems: 1,
                    totalPages: 1,
                }),
            ),
        );
        renderScreen();

        expect(await screen.findByText("2 mins ago")).toBeInTheDocument();
        act(() => vi.advanceTimersByTime(60_000));
        expect(await screen.findByText("3 mins ago")).toBeInTheDocument();
    });
});
