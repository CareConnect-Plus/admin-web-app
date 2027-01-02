import { describe, expect, it } from "vitest";

import { toAdminUser } from "@/features/auth/toAdminUser";
import type { AdminUser } from "@/features/auth/types";
import type { ApiConfig } from "@/lib/api/config";
import { mockCaller } from "@/mocks/caller";
import { stubAdminUser, stubMe } from "@/mocks/fixtures/stubMe";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0006 AC-23 (mocked groups with mocked and real auth);
// spec 0009 AC-12 (caller carries permissions from toAdminUser on both paths)

const BASE: ApiConfig = {
    baseUrl: "https://api.example.test",
    realGroups: [],
    mockLatencyMs: 0,
    appEnv: "development",
};
const MOCK_AUTH = BASE;
const REAL_AUTH: ApiConfig = { ...BASE, realGroups: ["auth"] };

const PLATFORM_EMAIL = "platform@careconnect.test";

function request(token?: string): Request {
    return new Request("https://api.example.test/api/v1/admin/sys/roles", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
}

function stateWith(user: AdminUser | null) {
    return () => ({
        auth: { isAuthenticated: user !== null, user, lastActivity: 0 },
    });
}

const realAdmin: AdminUser = {
    ...toAdminUser(stubMe(PLATFORM_EMAIL)),
    email: "real.admin@example.com",
    fullName: "Real Admin",
};

async function errorOf(result: ReturnType<typeof mockCaller>) {
    expect(result.error).toBeDefined();
    const response = result.error as Response;
    return { status: response.status, body: await response.json() };
}

describe("mockCaller with auth mocked", () => {
    it("returns the stub admin for a valid mock access token", () => {
        const result = mockCaller(
            request(createMockToken("access", PLATFORM_EMAIL)),
            "PLATFORM",
            MOCK_AUTH,
            stateWith(null),
        );

        expect(result.caller).toEqual({
            email: PLATFORM_EMAIL,
            fullName: stubMe(PLATFORM_EMAIL).fullName,
            roleName: "Platform Owner",
            portal: "PLATFORM",
            sessionId: stubMe(PLATFORM_EMAIL).sessionId,
            permissions: stubAdminUser(PLATFORM_EMAIL).permissions,
        });
    });

    it("answers 401 for a token that is not a mock token, even with an admin in the store", async () => {
        const result = mockCaller(
            request("eyJhbGciOiJIUzI1NiJ9.e30.sig"),
            "PLATFORM",
            MOCK_AUTH,
            stateWith(realAdmin),
        );

        expect(await errorOf(result)).toEqual({
            status: 401,
            body: {
                error: "UNAUTHORIZED",
                message: "Your session is not valid. Please sign in again.",
            },
        });
    });

    it("answers 403 on the other portal's prefix", async () => {
        const result = mockCaller(
            request(createMockToken("access", PLATFORM_EMAIL)),
            "TENANT",
            MOCK_AUTH,
            stateWith(null),
        );

        expect((await errorOf(result)).status).toBe(403);
    });
});

describe("mockCaller with auth real", () => {
    it("accepts a real bearer and returns the signed in admin from the store", () => {
        const result = mockCaller(
            request("eyJhbGciOiJIUzI1NiJ9.e30.sig"),
            "PLATFORM",
            REAL_AUTH,
            stateWith(realAdmin),
        );

        expect(result.caller).toEqual({
            email: "real.admin@example.com",
            fullName: "Real Admin",
            roleName: "Platform Owner",
            portal: "PLATFORM",
            sessionId: realAdmin.sessionId,
            permissions: realAdmin.permissions,
        });
    });

    it("accepts a leftover mock token too, still naming the admin in the store", () => {
        const result = mockCaller(
            request(createMockToken("access", PLATFORM_EMAIL)),
            "PLATFORM",
            REAL_AUTH,
            stateWith(realAdmin),
        );

        expect(result.caller?.email).toBe("real.admin@example.com");
    });

    it("falls back to the email when the admin has no full name", () => {
        const result = mockCaller(
            request("real-token"),
            "PLATFORM",
            REAL_AUTH,
            stateWith({ ...realAdmin, fullName: "" }),
        );

        expect(result.caller?.fullName).toBe("real.admin@example.com");
    });

    it("answers 401 with no bearer token", async () => {
        const result = mockCaller(
            request(),
            "PLATFORM",
            REAL_AUTH,
            stateWith(realAdmin),
        );

        expect((await errorOf(result)).status).toBe(401);
    });

    it("answers 401 when no admin is signed in", async () => {
        const result = mockCaller(
            request("real-token"),
            "PLATFORM",
            REAL_AUTH,
            stateWith(null),
        );

        expect((await errorOf(result)).status).toBe(401);
    });

    it("answers 403 on the other portal's prefix", async () => {
        const result = mockCaller(
            request("real-token"),
            "TENANT",
            REAL_AUTH,
            stateWith(realAdmin),
        );

        expect(await errorOf(result)).toEqual({
            status: 403,
            body: {
                error: "PERMISSION_DENIED",
                message: "You don't have access to this.",
            },
        });
    });
});
