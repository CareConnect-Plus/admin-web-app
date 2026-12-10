import type { Me } from "@/features/auth/types";
import type {
    SessionDetail,
    SessionEndedReason,
    SessionStatus,
} from "@/features/sessions/types";
import type { Portal } from "@/lib/api/types";
import { MOCK_IDLE_TIMEOUT_MINUTES } from "@/mocks/config";

/*
 * Seed sessions for the mock store (spec 0008 AC-21). Typed as
 * `SessionDetail`, which is built from the wire schema, so `tsc` catches
 * drift from the snapshot. About 30 per portal so the list pages three times,
 * every ended status at least once, and some rows with missing values so
 * "Not recorded" shows. Fixture data only, never real people.
 */

const MINUTE = 60_000;
/** STUB: the backend's hard limit on one session, 12 hours. */
export const MOCK_MAX_SESSION_MINUTES = 12 * 60;

const ORGANISATION: Record<Portal, { name: string; slug: string | null }> = {
    PLATFORM: { name: "CareConnect", slug: null },
    TENANT: { name: "Bright Care", slug: "brightcare" },
};

const PEOPLE = [
    "Adaeze Okafor",
    "Tunde Bakare",
    "Ngozi Eze",
    "Ibrahim Bello",
    "Folake Adeyemi",
    "Emeka Obi",
    "Hauwa Garba",
    "Segun Afolabi",
    "Chioma Nnadi",
    "Yusuf Danjuma",
    "Bisi Ogunleye",
    "Kelechi Uche",
    "Aisha Lawal",
    "Dayo Ojo",
    "Ifeoma Chukwu",
    "Musa Abdullahi",
    "Ronke Alabi",
    "Obinna Okeke",
    "Zainab Sule",
    "Gbenga Coker",
    "Nkechi Ibe",
] as const;

const ROLES: Record<Portal, readonly string[]> = {
    PLATFORM: [
        "Super Admin",
        "Operations Manager",
        "Billing Admin",
        "Support Lead",
    ],
    TENANT: [
        "Tenant Admin",
        "Clinical Manager",
        "Operations Manager",
        "KYC Officer",
    ],
};

const DEVICES = [
    "Chrome · Windows 11",
    "Edge · Windows 11",
    "Firefox · Windows 10",
    "Chrome · macOS Sonoma",
    "Safari · macOS Sequoia",
] as const;

/** Each ended status with the reasons that lead to it. */
const ENDINGS: readonly [SessionStatus, SessionEndedReason, string | null][] = [
    ["LOGGED_OUT", "LOGOUT", null],
    ["EXPIRED", "IDLE_OR_MAX_LIFETIME", null],
    ["TERMINATED", "TERMINATED_BY_ADMIN", "Stub Platform Owner"],
    ["REVOKED", "PASSWORD_RESET", null],
    ["REVOKED", "ACCOUNT_DISABLED", null],
];

function sessionIdFor(portal: Portal, n: number) {
    const base = portal === "PLATFORM" ? 0x4dcd3a00 : 0x7be21c00;
    return `SES-${(base + n).toString(16).toUpperCase()}`;
}

function iso(ms: number) {
    return new Date(ms).toISOString();
}

/** When an active session ends if nothing changes: idle or the 12 hour cap. */
export function mockExpiresAt(
    session: Pick<SessionDetail, "startedAt" | "lastActivityAt">,
    idleTimeoutMinutes: number,
): string {
    const idle =
        new Date(session.lastActivityAt).getTime() +
        idleTimeoutMinutes * MINUTE;
    const cap =
        new Date(session.startedAt).getTime() +
        MOCK_MAX_SESSION_MINUTES * MINUTE;
    return iso(Math.min(idle, cap));
}

type Seed = {
    sessionId: string;
    portal: Portal;
    email: string;
    fullName: string | null;
    roleName: string | null;
    device: string | null;
    ipAddress: string | null;
    startedMinutesAgo: number;
    activeMinutesAgo: number;
    status: SessionStatus;
    endedReason?: SessionEndedReason;
    endedBy?: string | null;
    override?: number;
};

function build(seed: Seed, now: number): SessionDetail {
    const org = ORGANISATION[seed.portal];
    const startedAt = iso(now - seed.startedMinutesAgo * MINUTE);
    const lastActivityAt = iso(now - seed.activeMinutesAgo * MINUTE);
    const idleTimeoutMinutes = seed.override ?? MOCK_IDLE_TIMEOUT_MINUTES;
    const active = seed.status === "ACTIVE";
    return {
        sessionId: seed.sessionId,
        user: {
            userId: `40000000-0000-4000-8000-${seed.sessionId.slice(4).padStart(12, "0")}`,
            email: seed.email,
            fullName: seed.fullName,
            avatarUrl: null,
        },
        roleName: seed.roleName,
        device: seed.device,
        userAgent: seed.device
            ? `Mozilla/5.0 (${seed.device}) AppleWebKit/537.36`
            : null,
        ipAddress: seed.ipAddress,
        portal: seed.portal,
        tenantSlug: org.slug,
        organisationName: org.name,
        startedAt,
        lastActivityAt,
        expiresAt: active
            ? mockExpiresAt({ startedAt, lastActivityAt }, idleTimeoutMinutes)
            : null,
        idleTimeoutMinutes,
        idleTimeoutOverridden: seed.override !== undefined,
        defaultIdleTimeoutMinutes: MOCK_IDLE_TIMEOUT_MINUTES,
        status: seed.status,
        endedAt: active ? null : lastActivityAt,
        endedReason: active ? null : (seed.endedReason ?? null),
        endedBy: active ? null : (seed.endedBy ?? null),
        current: false,
    };
}

/** The current session of a signed in admin, active a moment ago. */
export function mockCurrentSession(
    me: Pick<Me, "email" | "fullName" | "portal" | "sessionId">,
    roleName: string | null,
    now: number = Date.now(),
): SessionDetail {
    return build(
        {
            sessionId: me.sessionId,
            portal: me.portal,
            email: me.email,
            fullName: me.fullName,
            roleName,
            device: "Chrome · macOS Sonoma",
            ipAddress: "102.89.34.10",
            startedMinutesAgo: 5,
            activeMinutesAgo: 0,
            status: "ACTIVE",
        },
        now,
    );
}

/** The generated sessions of one portal, newest activity first. */
function generated(portal: Portal, now: number): SessionDetail[] {
    const roles = ROLES[portal];
    const offset = portal === "PLATFORM" ? 0 : 7;
    return Array.from({ length: 27 }, (_, i) => {
        const person = PEOPLE[(i + offset) % PEOPLE.length];
        const [first, last] = person.toLowerCase().split(" ");
        const ending = i >= 17 ? ENDINGS[(i - 17) % ENDINGS.length] : null;
        // STUB: a few rows miss a value, so "Not recorded" shows.
        const gap = i % 9 === 4;
        return build(
            {
                sessionId: sessionIdFor(portal, i + 1),
                portal,
                email: `${first}.${last}${i}@careconnect.test`,
                fullName: i % 11 === 6 ? null : person,
                roleName: gap ? null : roles[i % roles.length],
                device: gap ? null : DEVICES[i % DEVICES.length],
                ipAddress: gap ? null : `41.58.${10 + i}.${(i * 37) % 250}`,
                startedMinutesAgo: 30 + i * 41,
                activeMinutesAgo: 2 + i * 7,
                status: ending ? ending[0] : "ACTIVE",
                endedReason: ending?.[1],
                endedBy: ending?.[2],
                override: i % 6 === 3 ? 60 : undefined,
            },
            now,
        );
    });
}

/**
 * Every portal's seed sessions: the fixture admins' own (their mock sign in
 * session ids, so "This device" marks the right row) plus the generated ones.
 */
export function seedSessions(
    admins: readonly Pick<
        Me,
        "email" | "fullName" | "portal" | "sessionId" | "assignedRole"
    >[],
    now: number = Date.now(),
): Record<Portal, SessionDetail[]> {
    const own = (portal: Portal) =>
        admins
            .filter(admin => admin.portal === portal)
            .map(admin =>
                mockCurrentSession(admin, admin.assignedRole.name, now),
            );
    return {
        PLATFORM: [...own("PLATFORM"), ...generated("PLATFORM", now)],
        TENANT: [...own("TENANT"), ...generated("TENANT", now)],
    };
}
