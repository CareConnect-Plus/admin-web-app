import type { AuditChange, AuditRecord } from "@/features/audit/types";

/*
 * STUB: the platform audit log until its endpoints are connected (spec 0020).
 * The first six records are the Figma's; the rest repeat them further back so
 * the paging can be used. Replace this module with the audit log queries.
 */

// STUB: becomes the filter values endpoint.
// ASSUMED: the wire codes. The contract types them as plain strings.
export const AUDIT_EVENT_TYPES = [
    "THRESHOLD_CHANGE",
    "TENANT_SUSPENDED",
    "ADMIN_DEACTIVATED",
    "RENEWAL_EXTENDED",
    "PLAN_UPDATED",
    "TENANT_PROVISIONED",
] as const;

// STUB: becomes the filter values endpoint.
export const AUDIT_ENTITY_TYPES = [
    "PLATFORM_CONFIG",
    "TENANT",
    "ADMIN",
    "PLAN",
] as const;

type Actor = { id: string; name: string; role: string };

const AMINA: Actor = {
    id: "a0000000-0000-4000-8000-000000000001",
    name: "Amina Okafor",
    role: "Platform owner",
};
const CHINEDU: Actor = {
    id: "a0000000-0000-4000-8000-000000000002",
    name: "Chinedu Eze",
    role: "Operations admin",
};
const ESTHER: Actor = {
    id: "a0000000-0000-4000-8000-000000000003",
    name: "Esther Taiwo",
    role: "Operations admin",
};
const ZAINAB: Actor = {
    id: "a0000000-0000-4000-8000-000000000004",
    name: "Dr. Zainab Musa",
    role: "Operations admin",
};

// STUB: becomes the filter values endpoint.
export const AUDIT_ACTORS_STUB: readonly Actor[] = [
    AMINA,
    CHINEDU,
    ESTHER,
    ZAINAB,
];

// STUB: the contract sends no photo, so real rows fall back to initials.
export const AUDIT_ACTOR_PHOTOS_STUB: Readonly<Record<string, string>> = {
    [AMINA.id]: "/stub/avatars/carer-1.jpg",
    [CHINEDU.id]: "/stub/avatars/carer-3.jpg",
    [ESTHER.id]: "/stub/avatars/carer-2.jpg",
};

type Seed = {
    at: string;
    event: (typeof AUDIT_EVENT_TYPES)[number];
    entity: (typeof AUDIT_ENTITY_TYPES)[number];
    entityName: string;
    entityId: string | null;
    actor: Actor;
    ipAddress: string;
    sessionId: string;
    userAgent: string;
    changes: AuditChange[];
};

const change = (
    field: string,
    before: string | null,
    after: string | null,
): AuditChange => ({ field, before, after, changed: before !== after });

const FIGMA_EVENTS: readonly Seed[] = [
    {
        at: "2026-12-28T15:42:00Z",
        event: "THRESHOLD_CHANGE",
        entity: "PLATFORM_CONFIG",
        entityName: "API Latency & Error Alert Rules",
        entityId: null,
        actor: AMINA,
        ipAddress: "102.89.34.118",
        sessionId: "sess_88a41f92c0",
        userAgent: "Chrome 131 / macOS 15.2",
        changes: [
            change("max_api_latency_ms", "350", "300"),
            change("max_error_rate_pct", "2", "1.5"),
        ],
    },
    {
        at: "2026-12-28T11:18:00Z",
        event: "TENANT_SUSPENDED",
        entity: "TENANT",
        entityName: "Apex Domiciliary Care",
        entityId: "TEN-1011",
        actor: CHINEDU,
        ipAddress: "197.210.70.44",
        sessionId: "sess_41c7be0d35",
        userAgent: "Edge 131 / Windows 11",
        changes: [
            change("status", "ACTIVE", "SUSPENDED"),
            change("plan_code", "PROFESSIONAL", "PROFESSIONAL"),
        ],
    },
    {
        at: "2026-12-27T16:05:00Z",
        event: "ADMIN_DEACTIVATED",
        entity: "ADMIN",
        entityName: "Tunde Bakare",
        entityId: null,
        actor: ESTHER,
        ipAddress: "102.89.34.118",
        sessionId: "sess_c2905ea71b",
        userAgent: "Chrome 131 / Windows 11",
        changes: [change("status", "ACTIVE", "DEACTIVATED")],
    },
    {
        at: "2026-12-26T09:30:00Z",
        event: "RENEWAL_EXTENDED",
        entity: "TENANT",
        entityName: "Bright Care Health Services",
        entityId: "TEN-1002",
        actor: AMINA,
        ipAddress: "105.112.48.209",
        sessionId: "sess_7d13f6a8e2",
        userAgent: "Safari 18 / macOS 15.2",
        changes: [change("renewal_date", "2026-12-31", "2027-01-31")],
    },
    {
        at: "2026-12-24T14:12:00Z",
        event: "PLAN_UPDATED",
        entity: "PLAN",
        entityName: "Enterprise Plan",
        entityId: null,
        actor: ZAINAB,
        ipAddress: "41.58.122.91",
        sessionId: "sess_e09b52c4d6",
        userAgent: "Firefox 133 / Ubuntu 24.04",
        changes: [change("max_carers", "500", "750")],
    },
    {
        at: "2026-12-19T10:04:00Z",
        event: "TENANT_PROVISIONED",
        entity: "TENANT",
        entityName: "Abuja Nursing Group",
        entityId: "TEN-1004",
        actor: CHINEDU,
        ipAddress: "197.210.70.44",
        sessionId: "sess_16fa83d79c",
        userAgent: "Edge 131 / Windows 11",
        changes: [
            change("status", null, "ACTIVE"),
            change("plan_code", null, "STARTER"),
        ],
    },
];

/** Ten pages of six, as in the Figma. */
const ROUNDS = 10;
/** How far back each repeat sits, so the list stays newest first. */
const ROUND_DAYS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

// STUB: newest first, as the endpoint returns them.
export const AUDIT_LOG_STUB: readonly AuditRecord[] = Array.from(
    { length: ROUNDS },
    (_, round) =>
        FIGMA_EVENTS.map((seed, index): AuditRecord => {
            const n = round * FIGMA_EVENTS.length + index;
            const at = Date.parse(seed.at) - round * ROUND_DAYS * DAY_MS;
            return {
                event: {
                    id: `e0000000-0000-4000-8000-${String(n + 1).padStart(12, "0")}`,
                    reference: `AUD-${90412 - n}`,
                    at: new Date(at).toISOString(),
                    event: seed.event,
                    entity: seed.entity,
                    entityId: seed.entityId,
                    entityName: seed.entityName,
                    actorId: seed.actor.id,
                    actorName: seed.actor.name,
                    actorRole: seed.actor.role,
                    ipAddress: seed.ipAddress,
                },
                sessionId: seed.sessionId,
                userAgent: seed.userAgent,
                note: null,
                changes: seed.changes,
            };
        }),
).flat();
