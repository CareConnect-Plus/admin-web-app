import {
    MutationObserver,
    QueryObserver,
    focusManager,
    type QueryClient,
} from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { login, logout } from "@/features/auth/reducer/authSlice";
import type { SessionListParams } from "@/features/sessions/api/sessionsApi";
import {
    SESSIONS_REFETCH_MS,
    sessionsKeys,
    sessionsMutations,
    sessionsQueries,
} from "@/features/sessions/api/sessionsQueries";
import type { SessionDetail } from "@/features/sessions/types";
import { setSession } from "@/lib/api/session";
import { createTestQueryClient } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0008 AC-1 (portal prefix, no `scope`), AC-2 (status always
// sent), AC-7 (0 based page on the wire), AC-9 (30 second polling, details
// stop once ended), AC-12 (terminate settles the cache), AC-14 (timeout
// settles the cache)

async function signInAs(email: string) {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    store.dispatch(login(stubAdminUser(email)));
}

const PLATFORM_EMAIL = "platform@careconnect.test";
const TENANT_EMAIL = "anyone@careconnect.test";

const firstPage: SessionListParams = { status: "ALL", page: 0, size: 10 };

/** An active session on the platform portal that is not the caller's. */
function otherActiveSession(queryClient: QueryClient) {
    return queryClient
        .fetchQuery(
            sessionsQueries.list("PLATFORM", {
                ...firstPage,
                status: "ACTIVE",
            }),
        )
        .then(page => page.items.find(row => !row.current)!);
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
    store.dispatch(logout());
});

describe("sessionsKeys", () => {
    it("roots every key at ['sessions', portal], so caches never cross portals", () => {
        expect(sessionsKeys.lists("PLATFORM")).toEqual([
            "sessions",
            "PLATFORM",
            "list",
        ]);
        expect(sessionsKeys.summary("TENANT")).toEqual([
            "sessions",
            "TENANT",
            "summary",
        ]);
        expect(sessionsKeys.detail("PLATFORM", "SES-1")).toEqual([
            "sessions",
            "PLATFORM",
            "detail",
            "SES-1",
        ]);
        expect(sessionsKeys.list("PLATFORM", firstPage)).not.toEqual(
            sessionsKeys.list("TENANT", firstPage),
        );
    });
});

describe("sessionsQueries polling (AC-9)", () => {
    it("polls the list and summary every 30 seconds, only while the tab is visible", () => {
        for (const options of [
            sessionsQueries.list("PLATFORM", firstPage),
            sessionsQueries.summary("PLATFORM"),
        ]) {
            expect(options.refetchInterval).toBe(SESSIONS_REFETCH_MS);
            expect(options.refetchIntervalInBackground).toBe(false);
            expect(options.staleTime).toBe(SESSIONS_REFETCH_MS);
        }
        expect(SESSIONS_REFETCH_MS).toBe(30_000);
    });

    it("keeps the previous page on screen while the next one loads (AC-8)", () => {
        const options = sessionsQueries.list("PLATFORM", firstPage);
        const previous = { items: [], page: 0 };

        const placeholder = options.placeholderData as (
            previous: unknown,
        ) => unknown;

        expect(placeholder(previous)).toBe(previous);
    });

    it("polls details while the session is active and stops once it has ended", () => {
        const options = sessionsQueries.detail("PLATFORM", "SES-1");
        const interval = options.refetchInterval as (query: {
            state: { data?: Pick<SessionDetail, "status"> };
        }) => number | false;

        expect(interval({ state: { data: { status: "ACTIVE" } } })).toBe(
            SESSIONS_REFETCH_MS,
        );
        expect(interval({ state: { data: { status: "TERMINATED" } } })).toBe(
            false,
        );
        expect(interval({ state: { data: { status: "EXPIRED" } } })).toBe(
            false,
        );
        expect(interval({ state: {} })).toBe(false);
        expect(options.refetchIntervalInBackground).toBe(false);
    });
});

describe("sessionsQueries polling behaviour (AC-9)", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        focusManager.setFocused(undefined);
    });

    const emptyPage = {
        items: [],
        page: 0,
        size: 10,
        totalItems: 0,
        totalPages: 0,
    };

    it("refetches the list every 30 seconds while the tab is visible", async () => {
        const queryClient = createTestQueryClient();
        let calls = 0;
        const observer = new QueryObserver(queryClient, {
            ...sessionsQueries.list("PLATFORM", firstPage),
            queryFn: async () => {
                calls += 1;
                return emptyPage;
            },
        });
        const unsubscribe = observer.subscribe(() => {});
        await vi.advanceTimersByTimeAsync(0);
        expect(calls).toBe(1);

        await vi.advanceTimersByTimeAsync(SESSIONS_REFETCH_MS);
        expect(calls).toBe(2);

        await vi.advanceTimersByTimeAsync(SESSIONS_REFETCH_MS);
        expect(calls).toBe(3);

        unsubscribe();
    });

    it("does not refetch while the tab is hidden, and refetches once on return", async () => {
        const queryClient = createTestQueryClient();
        // The focus subscription lives on the client's mount, as the provider
        // does in the app.
        queryClient.mount();
        let calls = 0;
        const observer = new QueryObserver(queryClient, {
            ...sessionsQueries.list("PLATFORM", firstPage),
            queryFn: async () => {
                calls += 1;
                return emptyPage;
            },
        });
        const unsubscribe = observer.subscribe(() => {});
        await vi.advanceTimersByTimeAsync(0);
        expect(calls).toBe(1);

        focusManager.setFocused(false);
        await vi.advanceTimersByTimeAsync(SESSIONS_REFETCH_MS * 3);
        expect(calls).toBe(1);

        focusManager.setFocused(true);
        await vi.advanceTimersByTimeAsync(0);
        expect(calls).toBe(2);

        unsubscribe();
        queryClient.unmount();
    });

    it("stops polling details once the session has ended", async () => {
        const queryClient = createTestQueryClient();
        let calls = 0;
        const observer = new QueryObserver(queryClient, {
            ...sessionsQueries.detail("PLATFORM", "SES-1"),
            queryFn: async () => {
                calls += 1;
                return {
                    status: calls === 1 ? "ACTIVE" : "TERMINATED",
                } as unknown as SessionDetail;
            },
        });
        const unsubscribe = observer.subscribe(() => {});
        await vi.advanceTimersByTimeAsync(0);
        expect(calls).toBe(1);

        await vi.advanceTimersByTimeAsync(SESSIONS_REFETCH_MS);
        expect(calls).toBe(2);

        await vi.advanceTimersByTimeAsync(SESSIONS_REFETCH_MS * 3);
        expect(calls).toBe(2);

        unsubscribe();
    });
});

describe("sessionsQueries.list", () => {
    it("calls the platform prefix with status, page and size, and never scope (AC-1, AC-2)", async () => {
        await signInAs(PLATFORM_EMAIL);
        const queryClient = createTestQueryClient();

        await queryClient.fetchQuery(
            sessionsQueries.list("PLATFORM", { ...firstPage, page: 1 }),
        );

        const call = requests.at(-1)!;
        expect(call.pathname).toBe("/admin-service/api/v1/admin/sys/sessions");
        expect(call.searchParams.get("status")).toBe("ALL");
        expect(call.searchParams.get("page")).toBe("1");
        expect(call.searchParams.get("size")).toBe("10");
        expect(call.searchParams.has("scope")).toBe(false);
    });

    it("calls the tenant prefix for a tenant admin (AC-1)", async () => {
        await signInAs(TENANT_EMAIL);
        const queryClient = createTestQueryClient();

        const page = await queryClient.fetchQuery(
            sessionsQueries.list("TENANT", firstPage),
        );

        expect(requests.at(-1)!.pathname).toBe(
            "/admin-service/api/v1/admin/tenant/sessions",
        );
        expect(page.items.every(row => row.portal === "TENANT")).toBe(true);
    });

    it("sends search only when it is given", async () => {
        await signInAs(PLATFORM_EMAIL);
        const queryClient = createTestQueryClient();

        await queryClient.fetchQuery(
            sessionsQueries.list("PLATFORM", {
                ...firstPage,
                search: "sonoma",
            }),
        );

        expect(requests.at(-1)!.searchParams.get("search")).toBe("sonoma");
    });
});

describe("sessionsQueries.summary and detail", () => {
    it("reads the summary on the portal prefix without scope (AC-1)", async () => {
        await signInAs(PLATFORM_EMAIL);
        const queryClient = createTestQueryClient();

        const summary = await queryClient.fetchQuery(
            sessionsQueries.summary("PLATFORM"),
        );

        expect(requests.at(-1)!.pathname).toBe(
            "/admin-service/api/v1/admin/sys/sessions/summary",
        );
        expect(requests.at(-1)!.searchParams.has("scope")).toBe(false);
        expect(summary).toMatchObject({
            activeSessions: expect.any(Number),
            uniqueUsers: expect.any(Number),
            terminatedToday: expect.any(Number),
        });
    });

    it("encodes the session id in the details path", async () => {
        await signInAs(PLATFORM_EMAIL);
        const queryClient = createTestQueryClient();

        await expect(
            queryClient.fetchQuery(
                sessionsQueries.detail("PLATFORM", "SES/../x"),
            ),
        ).rejects.toMatchObject({ code: "SESSION_NOT_FOUND", status: 404 });
        expect(requests.at(-1)!.pathname).toBe(
            "/admin-service/api/v1/admin/sys/sessions/SES%2F..%2Fx",
        );
    });
});

describe("sessionsMutations.terminate (AC-12)", () => {
    function terminate(queryClient: QueryClient, sessionId: string) {
        const observer = new MutationObserver(
            queryClient,
            sessionsMutations.terminate(queryClient, "PLATFORM"),
        );
        return observer.mutate(sessionId);
    }

    it("cancels in flight details, then writes the server's session into the details cache", async () => {
        await signInAs(PLATFORM_EMAIL);
        const queryClient = createTestQueryClient();
        const target = await otherActiveSession(queryClient);
        const cancel = vi.spyOn(queryClient, "cancelQueries");

        await terminate(queryClient, target.sessionId);

        expect(cancel).toHaveBeenCalledWith({
            queryKey: sessionsKeys.detail("PLATFORM", target.sessionId),
        });
        expect(
            queryClient.getQueryData<SessionDetail>(
                sessionsKeys.detail("PLATFORM", target.sessionId),
            ),
        ).toMatchObject({
            sessionId: target.sessionId,
            status: "TERMINATED",
            endedReason: "TERMINATED_BY_ADMIN",
        });
    });

    it("invalidates the list and summary so they refetch", async () => {
        await signInAs(PLATFORM_EMAIL);
        const queryClient = createTestQueryClient();
        const target = await otherActiveSession(queryClient);
        await queryClient.fetchQuery(sessionsQueries.summary("PLATFORM"));

        await terminate(queryClient, target.sessionId);

        const listKey = sessionsKeys.list("PLATFORM", {
            ...firstPage,
            status: "ACTIVE",
        });
        expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
        expect(
            queryClient.getQueryState(sessionsKeys.summary("PLATFORM"))
                ?.isInvalidated,
        ).toBe(true);
    });

    it("turns off the global error toast, since the screen shows its own", () => {
        const queryClient = createTestQueryClient();

        expect(
            sessionsMutations.terminate(queryClient, "PLATFORM").meta,
        ).toEqual({ toast: false });
        expect(sessionsMutations.timeout(queryClient, "PLATFORM").meta).toEqual(
            { toast: false },
        );
    });
});

describe("sessionsMutations.timeout (AC-14)", () => {
    function setTimeoutTo(
        queryClient: QueryClient,
        sessionId: string,
        minutes: number | null,
    ) {
        const observer = new MutationObserver(
            queryClient,
            sessionsMutations.timeout(queryClient, "PLATFORM"),
        );
        return observer.mutate({ sessionId, minutes });
    }

    it("sends the minutes as idleTimeoutMinutes and caches the saved session", async () => {
        await signInAs(PLATFORM_EMAIL);
        const queryClient = createTestQueryClient();
        const target = await otherActiveSession(queryClient);
        let body: unknown;
        server.events.on("request:start", async ({ request }) => {
            if (request.method === "PATCH") body = await request.clone().json();
        });

        await setTimeoutTo(queryClient, target.sessionId, 60);

        expect(body).toEqual({ idleTimeoutMinutes: 60 });
        expect(
            queryClient.getQueryData<SessionDetail>(
                sessionsKeys.detail("PLATFORM", target.sessionId),
            ),
        ).toMatchObject({
            idleTimeoutMinutes: 60,
            idleTimeoutOverridden: true,
        });
    });

    it("sends null to go back to the platform default", async () => {
        await signInAs(PLATFORM_EMAIL);
        const queryClient = createTestQueryClient();
        const target = await otherActiveSession(queryClient);
        let body: unknown;
        server.events.on("request:start", async ({ request }) => {
            if (request.method === "PATCH") body = await request.clone().json();
        });

        const saved = await setTimeoutTo(queryClient, target.sessionId, null);

        expect(body).toEqual({ idleTimeoutMinutes: null });
        expect(saved.idleTimeoutOverridden).toBe(false);
        expect(saved.idleTimeoutMinutes).toBe(saved.defaultIdleTimeoutMinutes);
    });

    it("stores the change in the mock store", async () => {
        await signInAs(PLATFORM_EMAIL);
        const queryClient = createTestQueryClient();
        const target = await otherActiveSession(queryClient);

        await setTimeoutTo(queryClient, target.sessionId, 45);

        const stored = getMockStore().sessions!.PLATFORM.find(
            s => s.sessionId === target.sessionId,
        );
        expect(stored?.idleTimeoutMinutes).toBe(45);
    });
});
