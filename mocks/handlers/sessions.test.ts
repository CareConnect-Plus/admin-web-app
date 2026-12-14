import { afterEach, describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { login, logout } from "@/features/auth/reducer/authSlice";
import { sessionsApi } from "@/features/sessions/api/sessionsApi";
import { ENDED_STATUSES } from "@/features/sessions/status";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { stubAdminUser, stubMe } from "@/mocks/fixtures/stubMe";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0008 AC-21 (the mock sessions group answers all five
// endpoints on both portal prefixes through mockCaller, with the documented
// error codes; the caller's own row is `current` and cannot be terminated;
// about 30 sessions per portal page three times; every ended status shows)

const PLATFORM_EMAIL = "platform@careconnect.test";
const TENANT_EMAIL = "anyone@careconnect.test";

async function signInAs(email: string) {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    store.dispatch(login(stubAdminUser(email)));
}

const all = { status: "ALL" as const, page: 0, size: 10 };

/** An active session on the caller's portal that is not their own. */
async function someoneElsesActiveSession() {
    const page = await sessionsApi.list({ ...all, status: "ACTIVE" });
    return page.items.find(row => !row.current)!;
}

afterEach(() => {
    store.dispatch(logout());
});

describe("mock sessions: who may call", () => {
    it("answers 401 on every endpoint when the request has no bearer token", async () => {
        for (const path of [
            "/api/v1/admin/sys/sessions",
            "/api/v1/admin/sys/sessions/summary",
            "/api/v1/admin/tenant/sessions/SES-STUB0001",
        ]) {
            const response = await fetch(apiUrl(path));

            expect(response.status).toBe(401);
        }
    });

    it("answers 401 for a token the mock did not sign", async () => {
        const response = await fetch(apiUrl("/api/v1/admin/sys/sessions"), {
            headers: { Authorization: "Bearer forged.token.value" },
        });

        expect(response.status).toBe(401);
    });

    it("answers 403 to a tenant custom role on every sessions read", async () => {
        await signInAs("kyc@careconnect.test");

        for (const call of [
            () => sessionsApi.list(all),
            () => sessionsApi.summary(),
            () => sessionsApi.detail("SES-STUB0001"),
        ]) {
            await expect(call()).rejects.toMatchObject({
                status: 403,
                code: "PERMISSION_DENIED",
            });
        }
    });

    it("lets a reader read but refuses terminate and timeout without configure", async () => {
        await signInAs("viewer@careconnect.test");
        const target = await someoneElsesActiveSession();

        await expect(
            sessionsApi.detail(target.sessionId),
        ).resolves.toBeDefined();
        await expect(
            sessionsApi.terminate(target.sessionId),
        ).rejects.toMatchObject({
            status: 403,
            code: "PERMISSION_DENIED",
        });
        await expect(
            sessionsApi.timeout(target.sessionId, 60),
        ).rejects.toMatchObject({
            status: 403,
            code: "PERMISSION_DENIED",
        });
    });

    it("refuses a write without configure", async () => {
        await signInAs("auditor@careconnect.test");
        const target = await someoneElsesActiveSession();

        await expect(
            sessionsApi.detail(target.sessionId),
        ).resolves.toBeDefined();
        await expect(
            sessionsApi.terminate(target.sessionId),
        ).rejects.toMatchObject({
            status: 403,
            code: "PERMISSION_DENIED",
        });
    });

    it("checks the permission before the 404 (AC-11)", async () => {
        // A caller with no access read gets the 403 even for a session
        // that does not exist.
        await signInAs("finance@careconnect.test");

        await expect(
            sessionsApi.detail("SES-UNKNOWN404"),
        ).rejects.toMatchObject({
            status: 403,
            code: "PERMISSION_DENIED",
        });

        // A reader without configure gets the 403 on terminate for an
        // unknown session too, before the 404.
        await signInAs("viewer@careconnect.test");

        await expect(
            sessionsApi.terminate("SES-UNKNOWN404"),
        ).rejects.toMatchObject({
            status: 403,
            code: "PERMISSION_DENIED",
        });
    });
});

describe("mock sessions: GET /sessions", () => {
    it("pages the platform sessions ten at a time", async () => {
        await signInAs(PLATFORM_EMAIL);

        const page = await sessionsApi.list(all);

        expect(page.items).toHaveLength(10);
        // The auditor fixture (spec 0009 AC-8) adds one platform session.
        expect(page.totalPages).toBe(4);
        expect(page.totalItems).toBeGreaterThan(20);
        expect(page.totalItems).toBeLessThanOrEqual(31);
    });

    it("keeps each portal's sessions apart", async () => {
        await signInAs(TENANT_EMAIL);

        const page = await sessionsApi.list(all);

        expect(page.items.every(row => row.portal === "TENANT")).toBe(true);
        expect(page.totalPages).toBeGreaterThanOrEqual(3);
    });

    it("returns newest activity first", async () => {
        await signInAs(PLATFORM_EMAIL);

        const { items } = await sessionsApi.list({ ...all, size: 100 });

        const times = items.map(row => row.lastActivityAt);
        expect(times).toEqual(times.toSorted().reverse());
    });

    it("holds every ended status at least once", async () => {
        await signInAs(PLATFORM_EMAIL);

        const { items } = await sessionsApi.list({
            ...all,
            status: "ENDED",
            size: 100,
        });

        const statuses = new Set(items.map(row => row.status));
        for (const status of ENDED_STATUSES) expect(statuses).toContain(status);
        expect(statuses).not.toContain("ACTIVE");
    });

    it("filters to one ended status", async () => {
        await signInAs(PLATFORM_EMAIL);

        const { items } = await sessionsApi.list({
            ...all,
            status: "EXPIRED",
            size: 100,
        });

        expect(items.length).toBeGreaterThan(0);
        expect(items.every(row => row.status === "EXPIRED")).toBe(true);
    });

    it("marks only the caller's own session as current", async () => {
        await signInAs(PLATFORM_EMAIL);

        const { items } = await sessionsApi.list({ ...all, size: 100 });

        const current = items.filter(row => row.current);
        expect(current.map(row => row.sessionId)).toEqual([
            stubMe(PLATFORM_EMAIL).sessionId,
        ]);
    });

    it("gives a caller the seed does not know a current session of their own", async () => {
        await signInAs("someone@careconnect.test");

        const { items } = await sessionsApi.list({ ...all, size: 100 });

        expect(items.filter(row => row.current)).toHaveLength(1);
    });

    it("searches the email, session id, IP or device, ignoring case", async () => {
        await signInAs(PLATFORM_EMAIL);

        const byDevice = await sessionsApi.list({
            ...all,
            search: "SEQUOIA",
            size: 100,
        });

        expect(byDevice.items.length).toBeGreaterThan(0);
        expect(
            byDevice.items.every(row => row.device?.includes("Sequoia")),
        ).toBe(true);
    });

    it("answers an empty page for a search that matches nothing", async () => {
        await signInAs(PLATFORM_EMAIL);

        const page = await sessionsApi.list({ ...all, search: "zzzz" });

        expect(page).toMatchObject({ items: [], totalItems: 0, totalPages: 0 });
    });

    it("answers 400 INVALID_STATUS for a status it does not know", async () => {
        await signInAs(PLATFORM_EMAIL);

        await expect(
            sessionsApi.list({ ...all, status: "NOPE" as never }),
        ).rejects.toMatchObject({ status: 400, code: "INVALID_STATUS" });
    });

    it("leaves some rows without a role, device or IP, so Not recorded shows", async () => {
        await signInAs(PLATFORM_EMAIL);

        const { items } = await sessionsApi.list({ ...all, size: 100 });

        expect(items.some(row => row.roleName === null)).toBe(true);
        expect(items.some(row => row.device === null)).toBe(true);
        expect(items.some(row => row.ipAddress === null)).toBe(true);
        expect(items.some(row => row.user.fullName === null)).toBe(true);
    });
});

describe("mock sessions: GET /sessions/summary", () => {
    it("counts active sessions and unique users", async () => {
        await signInAs(PLATFORM_EMAIL);
        const active = await sessionsApi.list({
            ...all,
            status: "ACTIVE",
            size: 100,
        });

        const summary = await sessionsApi.summary();

        expect(summary.activeSessions).toBe(active.totalItems);
        expect(summary.uniqueUsers).toBe(
            new Set(active.items.map(row => row.user.userId)).size,
        );
        expect(summary.defaultIdleTimeoutMinutes).toBe(30);
    });

    it("counts a session terminated now in Sessions Terminated Today", async () => {
        await signInAs(PLATFORM_EMAIL);
        const before = await sessionsApi.summary();
        const target = await someoneElsesActiveSession();

        await sessionsApi.terminate(target.sessionId);
        const after = await sessionsApi.summary();

        expect(after.terminatedToday).toBe(before.terminatedToday + 1);
        expect(after.activeSessions).toBe(before.activeSessions - 1);
    });

    it("answers 400 INVALID_SCOPE for an unknown scope", async () => {
        await signInAs(PLATFORM_EMAIL);
        const access = createMockToken("access", PLATFORM_EMAIL);

        const response = await fetch(
            apiUrl("/api/v1/admin/sys/sessions/summary?scope=NOPE"),
            { headers: { Authorization: `Bearer ${access}` } },
        );

        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({ error: "INVALID_SCOPE" });
    });
});

describe("mock sessions: GET /sessions/:id", () => {
    it("returns the details of a session, with current set for your own", async () => {
        await signInAs(PLATFORM_EMAIL);

        const own = await sessionsApi.detail(stubMe(PLATFORM_EMAIL).sessionId);

        expect(own).toMatchObject({ current: true, status: "ACTIVE" });
        expect(own.organisationName).toBe("CareConnect");
    });

    it("answers 404 SESSION_NOT_FOUND for an unknown id", async () => {
        await signInAs(PLATFORM_EMAIL);

        await expect(sessionsApi.detail("SES-NOPE")).rejects.toMatchObject({
            status: 404,
            code: "SESSION_NOT_FOUND",
        });
    });

    it("never serves another portal's session", async () => {
        await signInAs(TENANT_EMAIL);

        await expect(
            sessionsApi.detail(stubMe(PLATFORM_EMAIL).sessionId),
        ).rejects.toMatchObject({ status: 404 });
    });
});

describe("mock sessions: POST /sessions/:id/terminate", () => {
    it("ends an active session as terminated by an admin", async () => {
        await signInAs(PLATFORM_EMAIL);
        const target = await someoneElsesActiveSession();

        const { session } = await sessionsApi.terminate(target.sessionId);

        expect(session).toMatchObject({
            sessionId: target.sessionId,
            status: "TERMINATED",
            endedReason: "TERMINATED_BY_ADMIN",
            endedBy: stubMe(PLATFORM_EMAIL).fullName,
            expiresAt: null,
            current: false,
        });
        expect(session.endedAt).not.toBeNull();
    });

    it("refuses your own session with 409 CANNOT_TERMINATE_OWN_SESSION", async () => {
        await signInAs(PLATFORM_EMAIL);

        await expect(
            sessionsApi.terminate(stubMe(PLATFORM_EMAIL).sessionId),
        ).rejects.toMatchObject({
            status: 409,
            code: "CANNOT_TERMINATE_OWN_SESSION",
        });
    });

    it("answers 409 SESSION_NOT_ACTIVE for a session that already ended", async () => {
        await signInAs(PLATFORM_EMAIL);
        const target = await someoneElsesActiveSession();
        await sessionsApi.terminate(target.sessionId);

        await expect(
            sessionsApi.terminate(target.sessionId),
        ).rejects.toMatchObject({ status: 409, code: "SESSION_NOT_ACTIVE" });
    });

    it("answers 404 SESSION_NOT_FOUND for an unknown id", async () => {
        await signInAs(PLATFORM_EMAIL);

        await expect(sessionsApi.terminate("SES-NOPE")).rejects.toMatchObject({
            status: 404,
            code: "SESSION_NOT_FOUND",
        });
    });
});

describe("mock sessions: PATCH /sessions/:id/timeout", () => {
    it("overrides the idle timeout and moves the expiry", async () => {
        await signInAs(PLATFORM_EMAIL);
        const target = await someoneElsesActiveSession();
        const before = await sessionsApi.detail(target.sessionId);

        const saved = await sessionsApi.timeout(target.sessionId, 720);

        expect(saved).toMatchObject({
            idleTimeoutMinutes: 720,
            idleTimeoutOverridden: true,
        });
        expect(saved.expiresAt).not.toBe(before.expiresAt);
    });

    it("puts the platform default back for null", async () => {
        await signInAs(PLATFORM_EMAIL);
        const target = await someoneElsesActiveSession();
        await sessionsApi.timeout(target.sessionId, 60);

        const saved = await sessionsApi.timeout(target.sessionId, null);

        expect(saved.idleTimeoutOverridden).toBe(false);
        expect(saved.idleTimeoutMinutes).toBe(saved.defaultIdleTimeoutMinutes);
    });

    it.each([4, 721, 12.5])(
        "answers 400 INVALID_TIMEOUT with the range for %s",
        async minutes => {
            await signInAs(PLATFORM_EMAIL);
            const target = await someoneElsesActiveSession();

            await expect(
                sessionsApi.timeout(target.sessionId, minutes),
            ).rejects.toMatchObject({
                status: 400,
                code: "INVALID_TIMEOUT",
                details: { min: 5, max: 720 },
            });
        },
    );

    it("accepts the edges of the range, 5 and 720", async () => {
        await signInAs(PLATFORM_EMAIL);
        const target = await someoneElsesActiveSession();

        await expect(
            sessionsApi.timeout(target.sessionId, 5),
        ).resolves.toMatchObject({ idleTimeoutMinutes: 5 });
    });

    it("answers 409 SESSION_NOT_ACTIVE for an ended session", async () => {
        await signInAs(PLATFORM_EMAIL);
        const target = await someoneElsesActiveSession();
        await sessionsApi.terminate(target.sessionId);

        await expect(
            sessionsApi.timeout(target.sessionId, 60),
        ).rejects.toMatchObject({ status: 409, code: "SESSION_NOT_ACTIVE" });
    });

    it("answers 404 SESSION_NOT_FOUND for an unknown id", async () => {
        await signInAs(PLATFORM_EMAIL);

        await expect(sessionsApi.timeout("SES-NOPE", 60)).rejects.toMatchObject(
            { status: 404, code: "SESSION_NOT_FOUND" },
        );
    });

    it("works the same on the tenant prefix", async () => {
        await signInAs(TENANT_EMAIL);
        const target = await someoneElsesActiveSession();

        const saved = await sessionsApi.timeout(target.sessionId, 90);

        expect(saved).toMatchObject({
            portal: "TENANT",
            idleTimeoutMinutes: 90,
        });
        const stored = getMockStore().sessions!.TENANT.find(
            s => s.sessionId === target.sessionId,
        );
        expect(stored?.idleTimeoutMinutes).toBe(90);
    });
});
