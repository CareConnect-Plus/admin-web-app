import axios from "axios";
import { QueryClient } from "@tanstack/react-query";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { apiClient } from "@/lib/api/client";
import { ApiClientError, MESSAGES } from "@/lib/api/errors";
import { getAccessToken, getRefreshToken, setSession } from "@/lib/api/session";
import { registerSessionEnd } from "@/lib/api/sessionEnd";
import { apiUrl } from "@/lib/api/url";
import { notify } from "@/lib/notify";
import { WRONG_PASSWORD } from "@/mocks/fixtures/auth";
import { server } from "@/mocks/node";
import { createMockToken, nowSeconds } from "@/mocks/tokens";

// covers: spec 0006 AC-1 (bearer on every authed call), AC-2 (error bodies
// over the wire), AC-5 (one refresh for many 401s, retried once), AC-6
// (failed refresh ends the session once)

const EMAIL = "platform@careconnect.test";
const AUTH = "/api/v1/admin/auth";
const TEST_PATH = "/api/v1/admin/test/thing";

/** Records the Authorization header of every request to a path, then lets the real handler answer. */
function spyOn(method: "get" | "post", path: string, wait = 0) {
    const seen: (string | null)[] = [];
    server.use(
        http[method](apiUrl(path), async ({ request }) => {
            seen.push(request.headers.get("Authorization"));
            if (wait) await delay(wait);
        }),
    );
    return seen;
}

/** A real mock session, with an access token that expired long ago. */
async function signInWithExpiredAccess(
    overrides: { refreshToken?: string } = {},
) {
    const tokens = await authApi.refresh({
        refreshToken: createMockToken("refresh", EMAIL),
    });
    setSession({
        ...tokens,
        accessToken: createMockToken("access", EMAIL, 0),
        ...overrides,
    });
}

let unregister: () => void;
const deps = {
    replace: vi.fn(),
    dispatch: vi.fn(),
    queryClient: new QueryClient(),
};

beforeEach(() => {
    deps.replace.mockReset();
    deps.dispatch.mockReset();
    deps.queryClient = new QueryClient();
    unregister = registerSessionEnd(deps);
    vi.spyOn(notify, "info").mockReturnValue("toast");
});

afterEach(() => {
    unregister();
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/");
});

describe("bearer token", () => {
    it("sends the access token on an authed call", async () => {
        const seen = spyOn("get", `${AUTH}/me`);
        const tokens = await authApi.refresh({
            refreshToken: createMockToken("refresh", EMAIL),
        });
        setSession(tokens);

        const me = await authApi.me();

        expect(me.email).toBe(EMAIL);
        expect(seen).toEqual([`Bearer ${tokens.accessToken}`]);
    });

    it("never sends the access token on a public (skipAuth) call", async () => {
        const seen = spyOn("post", `${AUTH}/login`);
        await signInWithExpiredAccess();

        await authApi.login({ email: EMAIL, password: "Valid-Pass-1!" });

        expect(seen).toEqual([null]);
    });
});

describe("refresh on 401", () => {
    it("refreshes once for three calls that get 401 together, and retries each with the new token", async () => {
        await signInWithExpiredAccess();
        const refreshes = spyOn("post", `${AUTH}/refresh`, 20);
        const meCalls = spyOn("get", `${AUTH}/me`);

        const results = await Promise.all([
            authApi.me(),
            authApi.me(),
            authApi.me(),
        ]);

        expect(results.map(me => me.email)).toEqual([EMAIL, EMAIL, EMAIL]);
        expect(refreshes).toHaveLength(1);
        const fresh = `Bearer ${getAccessToken()}`;
        expect(meCalls).toHaveLength(6);
        expect(meCalls.filter(header => header === fresh)).toHaveLength(3);
    });

    it("stores the new refresh token after a refresh", async () => {
        // Mock tokens issued in the same second are identical, so start older.
        await signInWithExpiredAccess({
            refreshToken: createMockToken("refresh", EMAIL, nowSeconds() - 60),
        });
        const before = getRefreshToken();

        await authApi.me();

        expect(getRefreshToken()).not.toBeNull();
        expect(getRefreshToken()).not.toBe(before);
    });

    it("retries a call only once, even if the retry gets 401 too", async () => {
        await signInWithExpiredAccess();
        const refreshes = spyOn("post", `${AUTH}/refresh`);
        server.use(
            http.get(apiUrl(`${AUTH}/me`), () =>
                HttpResponse.json(
                    { error: "UNAUTHORIZED", message: "Still no." },
                    { status: 401 },
                ),
            ),
        );

        await expect(authApi.me()).rejects.toMatchObject({
            status: 401,
            code: "UNAUTHORIZED",
        });
        expect(refreshes).toHaveLength(1);
    });

    it("does not refresh when a wrong password gets 401 on login", async () => {
        await signInWithExpiredAccess();
        const refreshes = spyOn("post", `${AUTH}/refresh`);

        await expect(
            authApi.login({ email: EMAIL, password: WRONG_PASSWORD }),
        ).rejects.toMatchObject({ status: 401, code: "INVALID_CREDENTIALS" });
        expect(refreshes).toHaveLength(0);
    });

    it("does not refresh a skipRefresh call (the reload restore's /auth/me)", async () => {
        await signInWithExpiredAccess();
        const refreshes = spyOn("post", `${AUTH}/refresh`);

        await expect(
            authApi.me(undefined, { skipRefresh: true }),
        ).rejects.toMatchObject({ status: 401 });
        expect(refreshes).toHaveLength(0);
    });

    it("does not refresh a 401 when no bearer token was sent", async () => {
        const refreshes = spyOn("post", `${AUTH}/refresh`);

        await expect(authApi.me()).rejects.toMatchObject({
            status: 401,
            code: "UNAUTHORIZED",
        });
        expect(refreshes).toHaveLength(0);
    });
});

describe("when the refresh fails", () => {
    it("rejects every waiting call with SESSION_ENDED and ends the session once", async () => {
        window.history.replaceState(null, "", "/roles?page=2");
        await signInWithExpiredAccess({ refreshToken: "not-a-valid-token" });
        deps.queryClient.setQueryData(["roles"], ["cached"]);
        const refreshes = spyOn("post", `${AUTH}/refresh`, 20);

        const results = await Promise.allSettled([
            authApi.me(),
            authApi.me(),
            authApi.me(),
        ]);

        for (const result of results) {
            expect(result.status).toBe("rejected");
            const reason = (result as PromiseRejectedResult).reason;
            expect(reason).toBeInstanceOf(ApiClientError);
            expect(reason).toMatchObject({
                status: 401,
                code: "SESSION_ENDED",
            });
        }
        expect(refreshes).toHaveLength(1);
        expect(notify.info).toHaveBeenCalledTimes(1);
        expect(notify.info).toHaveBeenCalledWith(MESSAGES.SESSION_ENDED);
        expect(deps.replace).toHaveBeenCalledTimes(1);
        expect(deps.replace).toHaveBeenCalledWith(
            "/sign-in?next=%2Froles%3Fpage%3D2",
        );
        expect(deps.dispatch).toHaveBeenCalledWith(
            expect.objectContaining({ type: "auth/logout" }),
        );
        expect(deps.queryClient.getQueryCache().getAll()).toHaveLength(0);
        expect(getAccessToken()).toBeNull();
        expect(getRefreshToken()).toBeNull();
    });

    it("never puts a token in the error the caller sees", async () => {
        await signInWithExpiredAccess({ refreshToken: "secret-refresh" });

        const error = await authApi.me().catch((caught: unknown) => caught);

        expect(JSON.stringify(error)).not.toContain("secret-refresh");
        expect(String((error as Error).message)).not.toContain("mock.");
    });
});

describe("error bodies over the wire", () => {
    const get = () => apiClient.get(TEST_PATH, { skipAuth: true });
    const answer = (response: () => Response) =>
        server.use(http.get(apiUrl(TEST_PATH), response));

    it("keeps the error and message of a 400 body", async () => {
        answer(() =>
            HttpResponse.json(
                { error: "VALIDATION_ERROR", message: "Enter a role name." },
                { status: 400 },
            ),
        );

        await expect(get()).rejects.toMatchObject({
            status: 400,
            code: "VALIDATION_ERROR",
            message: "Enter a role name.",
        });
    });

    it("maps a 502 with no JSON to UNKNOWN with status 502", async () => {
        answer(() => new HttpResponse("Bad gateway", { status: 502 }));

        await expect(get()).rejects.toMatchObject({
            status: 502,
            code: "UNKNOWN",
            message: MESSAGES.UNKNOWN,
        });
    });

    it("maps a network failure to NETWORK", async () => {
        answer(() => HttpResponse.error());

        await expect(get()).rejects.toMatchObject({
            status: null,
            code: "NETWORK",
            message: MESSAGES.NETWORK,
        });
    });

    it("gives a 403 with no message the permission copy", async () => {
        answer(() => new HttpResponse(null, { status: 403 }));

        await expect(get()).rejects.toMatchObject({
            status: 403,
            message: "You don't have permission to do that.",
        });
    });

    it("rethrows an aborted call as is, not as an ApiClientError", async () => {
        answer(() => HttpResponse.json({}));
        const controller = new AbortController();
        controller.abort();

        const error = await apiClient
            .get(TEST_PATH, { skipAuth: true, signal: controller.signal })
            .catch((caught: unknown) => caught);

        expect(axios.isCancel(error)).toBe(true);
        expect(error).not.toBeInstanceOf(ApiClientError);
    });
});
