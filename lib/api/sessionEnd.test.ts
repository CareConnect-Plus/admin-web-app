import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Tokens } from "@/features/auth/types";
import { MESSAGES } from "@/lib/api/errors";
import { getRefreshToken, setSession } from "@/lib/api/session";
import {
    endSession,
    registerSessionEnd,
    signInHref,
} from "@/lib/api/sessionEnd";
import { notify } from "@/lib/notify";

// covers: spec 0006 AC-6 (one toast, one redirect with next, cache cleared)

const tokens = {
    accessToken: "a",
    expiresInSeconds: 900,
    refreshToken: "r",
    refreshExpiresAt: "2099-01-01T00:00:00Z",
    sessionId: "s",
} as Tokens;

const at = (url: string) => window.history.replaceState(null, "", url);

beforeEach(() => {
    vi.spyOn(notify, "info").mockReturnValue("toast");
});

afterEach(() => {
    vi.restoreAllMocks();
    at("/");
});

describe("signInHref", () => {
    it("carries the current path and query as next", () => {
        at("/roles?status=ACTIVE&page=2");

        expect(signInHref()).toBe(
            "/sign-in?next=%2Froles%3Fstatus%3DACTIVE%26page%3D2",
        );
    });

    it("is plain /sign-in when already on the sign in page", () => {
        at("/sign-in?next=%2Froles");

        expect(signInHref()).toBe("/sign-in");
    });

    it("uses the portal's sign in route when the portal is known (spec 0002 AC-16)", () => {
        at("/roles");

        expect(signInHref("PLATFORM")).toBe("/platform/sign-in?next=%2Froles");
        expect(signInHref("TENANT")).toBe("/sign-in?next=%2Froles");
    });

    it("routes a platform only page to platform sign in when no portal is known", () => {
        at("/tenants/abc");

        expect(signInHref()).toBe("/platform/sign-in?next=%2Ftenants%2Fabc");
    });

    it("is plain when already on platform sign in", () => {
        at("/platform/sign-in?next=%2Ftenants");

        expect(signInHref("PLATFORM")).toBe("/platform/sign-in");
    });
});

describe("endSession", () => {
    function register() {
        const deps = {
            replace: vi.fn(),
            dispatch: vi.fn(),
            queryClient: new QueryClient(),
        };
        const unregister = registerSessionEnd(deps);
        return { deps, unregister };
    }

    it("clears tokens and cache, signs out, toasts and redirects", () => {
        at("/tenants");
        setSession(tokens);
        const { deps, unregister } = register();
        deps.queryClient.setQueryData(["roles"], []);

        endSession({ reason: "expired" });

        expect(getRefreshToken()).toBeNull();
        expect(deps.queryClient.getQueryCache().getAll()).toHaveLength(0);
        expect(deps.dispatch).toHaveBeenCalledWith(
            expect.objectContaining({ type: "auth/logout" }),
        );
        expect(notify.info).toHaveBeenCalledWith(MESSAGES.SESSION_ENDED);
        expect(deps.replace).toHaveBeenCalledWith(
            "/platform/sign-in?next=%2Ftenants",
        );
        unregister();
    });

    it("reads the portal before signing out, and routes by it", () => {
        at("/roles");
        setSession(tokens);
        const deps = {
            replace: vi.fn(),
            dispatch: vi.fn(),
            queryClient: new QueryClient(),
            getPortal: vi.fn(() => "PLATFORM" as const),
        };
        const unregister = registerSessionEnd(deps);

        endSession({ reason: "expired" });

        expect(deps.getPortal.mock.invocationCallOrder[0]).toBeLessThan(
            deps.dispatch.mock.invocationCallOrder[0],
        );
        expect(deps.replace).toHaveBeenCalledWith(
            "/platform/sign-in?next=%2Froles",
        );
        unregister();
    });

    it("runs once per ending, however often it is called", () => {
        setSession(tokens);
        const { deps, unregister } = register();

        endSession({ reason: "expired" });
        endSession({ reason: "expired" });

        expect(notify.info).toHaveBeenCalledTimes(1);
        expect(deps.replace).toHaveBeenCalledTimes(1);
        unregister();
    });

    it("runs again for a later session", () => {
        setSession(tokens);
        const { deps, unregister } = register();
        endSession({ reason: "expired" });

        setSession(tokens);
        endSession({ reason: "expired" });

        expect(deps.replace).toHaveBeenCalledTimes(2);
        unregister();
    });

    it("still clears the tokens before anything is registered", () => {
        setSession(tokens);

        expect(() => endSession({ reason: "expired" })).not.toThrow();
        expect(getRefreshToken()).toBeNull();
    });

    it("keeps a newer registration when an older one unregisters", () => {
        setSession(tokens);
        const first = register();
        const second = register();

        first.unregister();
        endSession({ reason: "expired" });

        expect(second.deps.replace).toHaveBeenCalledTimes(1);
        expect(first.deps.replace).not.toHaveBeenCalled();
        second.unregister();
    });
});
