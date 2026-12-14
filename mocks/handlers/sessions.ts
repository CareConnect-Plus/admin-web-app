import { http, HttpResponse } from "msw/http";

import {
    SESSION_LIST_STATUSES,
    SESSION_SCOPES,
    type SessionDetail,
    type SessionListStatus,
    type SessionRow,
    type SessionSummary,
    type SessionTerminated,
    type SessionTimeoutInput,
} from "@/features/sessions/types";
import { isTodayInLagos } from "@/lib/format";
import { LIMITS } from "@/lib/limits";
import type { Page, Portal } from "@/lib/api/types";
import { apiUrl } from "@/lib/api/url";
import type { Permission } from "@/features/permissions/types";
import { mockCaller, requirePermission, type Caller } from "@/mocks/caller";
import { MOCK_IDLE_TIMEOUT_MINUTES } from "@/mocks/config";
import {
    mockCurrentSession,
    mockExpiresAt,
    seedSessions,
} from "@/mocks/fixtures/sessions";
import { stubAdmins } from "@/mocks/fixtures/stubMe";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `sessions` group (spec 0008 AC-21): list, summary, detail,
 * terminate and timeout on both portal prefixes, backed by the mock store.
 * A row is `current` when its id is the caller's session (from `mockCaller`).
 * Lines that fake backend rules are marked `STUB:`, unconfirmed message text
 * `ASSUMED:`.
 */

const PREFIXES: Record<Portal, string> = {
    PLATFORM: "/api/v1/admin/sys/sessions",
    TENANT: "/api/v1/admin/tenant/sessions",
};

const DEFAULT_PAGE_SIZE = 10;

const ENDED_STATUSES = ["LOGGED_OUT", "EXPIRED", "TERMINATED", "REVOKED"];

/** The portal's sessions, seeded on first use. */
function sessionsOf(portal: Portal): SessionDetail[] {
    const store = getMockStore();
    store.sessions ??= seedSessions(stubAdmins());
    return store.sessions[portal];
}

/**
 * STUB: the caller's own session is active and was used just now. A caller
 * the seed does not know (real `auth`, or any other email) gets one.
 */
function touchCallerSession(portal: Portal, caller: Caller) {
    const sessions = sessionsOf(portal);
    const own = sessions.find(s => s.sessionId === caller.sessionId);
    if (!own) {
        sessions.unshift(mockCurrentSession(caller, null));
        return;
    }
    if (own.status !== "ACTIVE") return;
    own.lastActivityAt = new Date().toISOString();
    own.expiresAt = mockExpiresAt(own, own.idleTimeoutMinutes);
}

function withCurrent(session: SessionDetail, caller: Caller): SessionDetail {
    return { ...session, current: session.sessionId === caller.sessionId };
}

function toRow(session: SessionDetail): SessionRow {
    return {
        sessionId: session.sessionId,
        user: session.user,
        roleName: session.roleName,
        device: session.device,
        ipAddress: session.ipAddress,
        startedAt: session.startedAt,
        lastActivityAt: session.lastActivityAt,
        status: session.status,
        portal: session.portal,
        tenantSlug: session.tenantSlug,
        organisationName: session.organisationName,
        current: session.current,
    };
}

function matchesStatus(session: SessionDetail, status: SessionListStatus) {
    if (status === "ALL") return true;
    if (status === "ENDED") return ENDED_STATUSES.includes(session.status);
    return session.status === status;
}

/** STUB: search matches the email, session id, IP or device, any case. */
function matchesSearch(session: SessionDetail, search: string) {
    if (!search) return true;
    return [
        session.user.email,
        session.sessionId,
        session.ipAddress,
        session.device,
    ].some(value => value?.toLowerCase().includes(search));
}

function sessionNotFound() {
    return apiError(404, "SESSION_NOT_FOUND", "This session no longer exists."); // ASSUMED: message text
}

function sessionNotActive() {
    return apiError(
        409,
        "SESSION_NOT_ACTIVE",
        "This session has already ended.",
    ); // ASSUMED: message text
}

function handlersFor(portal: Portal) {
    const url = apiUrl(PREFIXES[portal]);

    /** The caller and the session named in the path, or an error response. */
    function find(
        request: Request,
        sessionId: unknown,
        permission: Permission,
    ) {
        const auth = mockCaller(request, portal);
        if (auth.error) return { error: auth.error };
        const denied = requirePermission(auth.caller, permission);
        if (denied) return { error: denied };
        touchCallerSession(portal, auth.caller);
        const session = sessionsOf(portal).find(s => s.sessionId === sessionId);
        if (!session) return { error: sessionNotFound() };
        return { caller: auth.caller, session };
    }

    return [
        // Before `/:sessionId`, so `/sessions/summary` never reads as an id.
        http.get(`${url}/summary`, async ({ request }) => {
            await mockLatency();
            const auth = mockCaller(request, portal);
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                "ACCESS_MANAGEMENT.read",
            );
            if (denied) return denied;
            touchCallerSession(portal, auth.caller);

            const scope = new URL(request.url).searchParams.get("scope");
            if (
                scope !== null &&
                !(SESSION_SCOPES as readonly string[]).includes(scope)
            ) {
                return apiError(400, "INVALID_SCOPE", "Unknown scope."); // ASSUMED: message text
            }

            const sessions = sessionsOf(portal);
            const active = sessions.filter(s => s.status === "ACTIVE");
            const body: SessionSummary = {
                activeSessions: active.length,
                uniqueUsers: new Set(active.map(s => s.user.userId)).size,
                terminatedToday: sessions.filter(
                    s =>
                        s.status === "TERMINATED" &&
                        s.endedAt !== null &&
                        isTodayInLagos(s.endedAt),
                ).length,
                defaultIdleTimeoutMinutes: MOCK_IDLE_TIMEOUT_MINUTES,
            };
            return HttpResponse.json(body);
        }),

        http.get(`${url}/:sessionId`, async ({ request, params }) => {
            await mockLatency();
            const found = find(
                request,
                params.sessionId,
                "ACCESS_MANAGEMENT.read",
            );
            if (found.error) return found.error;
            return HttpResponse.json(withCurrent(found.session, found.caller));
        }),

        http.post(
            `${url}/:sessionId/terminate`,
            async ({ request, params }) => {
                await mockLatency();
                const found = find(
                    request,
                    params.sessionId,
                    "ACCESS_MANAGEMENT.configure",
                );
                if (found.error) return found.error;
                const { caller, session } = found;

                // STUB: the backend refuses to end the caller's own session.
                if (session.sessionId === caller.sessionId) {
                    return apiError(
                        409,
                        "CANNOT_TERMINATE_OWN_SESSION",
                        "You cannot end your own session.",
                    ); // ASSUMED: message text
                }
                if (session.status !== "ACTIVE") return sessionNotActive();

                session.status = "TERMINATED";
                session.endedAt = new Date().toISOString();
                session.endedReason = "TERMINATED_BY_ADMIN";
                session.endedBy = caller.fullName; // STUB: a display name
                session.expiresAt = null;

                const body: SessionTerminated = {
                    message: "Session terminated.", // ASSUMED: message text
                    session: withCurrent(session, caller),
                };
                return HttpResponse.json(body);
            },
        ),

        http.patch(`${url}/:sessionId/timeout`, async ({ request, params }) => {
            await mockLatency();
            const found = find(
                request,
                params.sessionId,
                "ACCESS_MANAGEMENT.configure",
            );
            if (found.error) return found.error;
            const { caller, session } = found;

            const input = await readJson<SessionTimeoutInput>(request);
            const minutes = input.idleTimeoutMinutes ?? null;
            const { min, max } = LIMITS.session.idleTimeoutMinutes;
            // STUB: the backend's rule, a whole number from 5 to 720, or null.
            // ASSUMED: the range is checked before the ACTIVE check, so an ended
            // session with a bad body answers 400 rather than 409.
            if (
                minutes !== null &&
                (!Number.isInteger(minutes) || minutes < min || minutes > max)
            ) {
                return apiError(
                    400,
                    "INVALID_TIMEOUT",
                    `Timeout must be between ${min} and ${max} minutes.`,
                    { min, max },
                ); // ASSUMED: message text
            }
            if (session.status !== "ACTIVE") return sessionNotActive();

            session.idleTimeoutOverridden = minutes !== null;
            session.idleTimeoutMinutes =
                minutes ?? session.defaultIdleTimeoutMinutes;
            session.expiresAt = mockExpiresAt(
                session,
                session.idleTimeoutMinutes,
            );
            return HttpResponse.json(withCurrent(session, caller));
        }),

        http.get(url, async ({ request }) => {
            await mockLatency();
            const auth = mockCaller(request, portal);
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                "ACCESS_MANAGEMENT.read",
            );
            if (denied) return denied;
            touchCallerSession(portal, auth.caller);

            const params = new URL(request.url).searchParams;
            // STUB: the backend default is ACTIVE when no status is sent.
            const status = params.get("status") ?? "ACTIVE";
            if (
                !(SESSION_LIST_STATUSES as readonly string[]).includes(status)
            ) {
                return apiError(400, "INVALID_STATUS", "Unknown status."); // ASSUMED: message text
            }
            const search = (params.get("search") ?? "").trim().toLowerCase();
            const page = Math.max(0, Number(params.get("page") ?? 0) || 0);
            const size = Math.max(
                1,
                Number(params.get("size") ?? DEFAULT_PAGE_SIZE) ||
                    DEFAULT_PAGE_SIZE,
            );

            const matching = sessionsOf(portal)
                .filter(
                    s =>
                        matchesStatus(s, status as SessionListStatus) &&
                        matchesSearch(s, search),
                )
                // STUB: newest activity first.
                .toSorted((a, b) =>
                    b.lastActivityAt.localeCompare(a.lastActivityAt),
                );
            const body: Page<SessionRow> = {
                items: matching
                    .slice(page * size, page * size + size)
                    .map(s => toRow(withCurrent(s, auth.caller))),
                page,
                size,
                totalItems: matching.length,
                totalPages: Math.ceil(matching.length / size),
            };
            return HttpResponse.json(body);
        }),
    ];
}

export const sessionsHandlers = [
    ...handlersFor("PLATFORM"),
    ...handlersFor("TENANT"),
];
