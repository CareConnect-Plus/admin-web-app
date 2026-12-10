import { describe, expect, it } from "vitest";

import { SESSION_STATUSES } from "@/features/sessions/types";
import {
    MOCK_MAX_SESSION_MINUTES,
    mockExpiresAt,
    seedSessions,
} from "@/mocks/fixtures/sessions";
import { stubAdmins } from "@/mocks/fixtures/stubMe";

// covers: spec 0008 AC-21 (fixtures give each stub admin a current session,
// sessions in every ended status, and about 30 sessions per portal)

const NOW = Date.parse("2026-12-10T09:00:00Z");

describe("mockExpiresAt", () => {
    it("ends at the idle timeout after the last activity", () => {
        expect(
            mockExpiresAt(
                {
                    startedAt: "2026-12-10T08:00:00Z",
                    lastActivityAt: "2026-12-10T08:30:00Z",
                },
                30,
            ),
        ).toBe("2026-12-10T09:00:00.000Z");
    });

    it("never runs past the 12 hour cap from the start", () => {
        expect(MOCK_MAX_SESSION_MINUTES).toBe(720);
        expect(
            mockExpiresAt(
                {
                    startedAt: "2026-12-10T00:00:00Z",
                    lastActivityAt: "2026-12-10T11:50:00Z",
                },
                60,
            ),
        ).toBe("2026-12-10T12:00:00.000Z");
    });
});

describe("seedSessions", () => {
    const seeded = seedSessions(stubAdmins(), NOW);

    it("gives every stub admin an active session under their sign in session id", () => {
        for (const admin of stubAdmins()) {
            const own = seeded[admin.portal].find(
                s => s.sessionId === admin.sessionId,
            );
            expect(own, admin.email).toMatchObject({
                status: "ACTIVE",
                user: { email: admin.email },
            });
        }
    });

    it("seeds about 30 sessions per portal with unique ids", () => {
        for (const portal of ["PLATFORM", "TENANT"] as const) {
            const ids = seeded[portal].map(s => s.sessionId);
            expect(ids.length).toBeGreaterThan(20);
            expect(ids.length).toBeLessThanOrEqual(40);
            expect(new Set(ids).size).toBe(ids.length);
        }
    });

    it("holds every session status on each portal", () => {
        for (const portal of ["PLATFORM", "TENANT"] as const) {
            const statuses = new Set(seeded[portal].map(s => s.status));
            expect([...statuses].toSorted()).toEqual(
                [...SESSION_STATUSES].toSorted(),
            );
        }
    });

    it("keeps ended fields empty on active sessions and filled on ended ones", () => {
        for (const session of seeded.PLATFORM) {
            if (session.status === "ACTIVE") {
                expect(session.endedAt).toBeNull();
                expect(session.expiresAt).not.toBeNull();
            } else {
                expect(session.endedAt).not.toBeNull();
                expect(session.expiresAt).toBeNull();
            }
        }
    });

    it("marks an override only where the minutes differ from the default seed", () => {
        const overridden = seeded.PLATFORM.filter(s => s.idleTimeoutOverridden);

        expect(overridden.length).toBeGreaterThan(0);
        for (const session of seeded.PLATFORM) {
            if (!session.idleTimeoutOverridden) {
                expect(session.idleTimeoutMinutes).toBe(
                    session.defaultIdleTimeoutMinutes,
                );
            }
        }
    });
});
