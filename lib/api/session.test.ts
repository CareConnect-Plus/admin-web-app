import { describe, expect, it } from "vitest";

import type { Tokens } from "@/features/auth/types";
import {
    clearSession,
    getAccessExpiresAt,
    getAccessToken,
    getIdleTimeoutMinutes,
    getPendingRefresh,
    getRefreshToken,
    hasStoredSession,
    sessionGeneration,
    setPendingRefresh,
    setSession,
} from "@/lib/api/session";

// covers: spec 0006 AC-4 (access token in memory only; sessionStorage holds
// only the refresh token, its expiry and the session id)

const tokens = {
    accessToken: "access-secret",
    tokenType: "Bearer",
    expiresInSeconds: 900,
    refreshToken: "refresh-secret",
    refreshExpiresAt: "2099-01-01T00:00:00Z",
    sessionId: "session-1",
    idleTimeoutMinutes: 30,
    trustedDeviceToken: "device-secret",
    trustedDeviceExpiresAt: "2099-01-01T00:00:00Z",
    user: {} as Tokens["user"],
} as Tokens;

const stored = () => window.sessionStorage.getItem("cc.session");

describe("setSession", () => {
    it("keeps the access token in memory with its expiry", () => {
        const before = Date.now();

        setSession(tokens);

        expect(getAccessToken()).toBe("access-secret");
        expect(getAccessExpiresAt()).toBeGreaterThanOrEqual(
            before + 900 * 1000,
        );
    });

    it("keeps the idle limit in memory, and clearSession forgets it", () => {
        setSession(tokens);
        expect(getIdleTimeoutMinutes()).toBe(30);

        clearSession();
        expect(getIdleTimeoutMinutes()).toBeNull();
    });

    it("takes a changed idle limit from a token refresh", () => {
        setSession(tokens);
        setSession({ ...tokens, idleTimeoutMinutes: 5 });
        expect(getIdleTimeoutMinutes()).toBe(5);
    });

    it("stores exactly the refresh token, its expiry and the session id", () => {
        setSession(tokens);

        expect(JSON.parse(stored() ?? "null")).toEqual({
            refreshToken: "refresh-secret",
            refreshExpiresAt: "2099-01-01T00:00:00Z",
            sessionId: "session-1",
        });
    });

    it("never writes the access or device token to any storage", () => {
        setSession(tokens);

        const everything = [
            ...Object.values({ ...window.sessionStorage }),
            ...Object.values({ ...window.localStorage }),
        ].join(" ");
        expect(everything).not.toContain("access-secret");
        expect(everything).not.toContain("device-secret");
    });

    it("moves the session generation on", () => {
        const before = sessionGeneration();

        setSession(tokens);

        expect(sessionGeneration()).toBe(before + 1);
    });
});

describe("clearSession", () => {
    it("forgets every token, the stored session and any pending refresh", () => {
        setSession(tokens);
        setPendingRefresh(Promise.resolve("x"));
        const before = sessionGeneration();

        clearSession();

        expect(getAccessToken()).toBeNull();
        expect(getAccessExpiresAt()).toBeNull();
        expect(getRefreshToken()).toBeNull();
        expect(stored()).toBeNull();
        expect(getPendingRefresh()).toBeNull();
        expect(sessionGeneration()).toBe(before + 1);
    });
});

describe("getRefreshToken", () => {
    it("reads the refresh token back from storage (a reload in the same tab)", () => {
        window.sessionStorage.setItem(
            "cc.session",
            JSON.stringify({ refreshToken: "r", refreshExpiresAt: "" }),
        );

        expect(getRefreshToken()).toBe("r");
    });

    it.each([
        ["corrupt JSON", "{not json"],
        ["an empty refresh token", JSON.stringify({ refreshToken: "" })],
        ["a missing refresh token", JSON.stringify({ sessionId: "s" })],
    ])("returns null for %s", (_label, raw) => {
        window.sessionStorage.setItem("cc.session", raw);

        expect(getRefreshToken()).toBeNull();
    });
});

describe("hasStoredSession", () => {
    const store = (refreshExpiresAt: string) =>
        window.sessionStorage.setItem(
            "cc.session",
            JSON.stringify({ refreshToken: "r", refreshExpiresAt }),
        );
    const now = Date.parse("2026-06-01T12:00:00Z");

    it("is true while the refresh token is before its expiry", () => {
        store("2026-06-01T12:00:01Z");

        expect(hasStoredSession(now)).toBe(true);
    });

    it("is false at or after the expiry", () => {
        store("2026-06-01T12:00:00Z");

        expect(hasStoredSession(now)).toBe(false);
    });

    it("is false when the expiry cannot be read", () => {
        store("not a date");

        expect(hasStoredSession(now)).toBe(false);
    });

    it("is false with nothing stored", () => {
        expect(hasStoredSession(now)).toBe(false);
    });
});
