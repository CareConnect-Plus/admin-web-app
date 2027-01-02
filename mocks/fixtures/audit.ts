import type { AuditChange, AuditRecord } from "@/features/audit/types";
import { mockAdminId } from "@/mocks/fixtures/admins";

/*
 * STUB: a made up platform audit log for the mock `monitoring` group (spec
 * 0020), newest first. The actors are the mock platform admins, so the actor
 * filter finds their events. Fixture data only, never real people.
 */

type Actor = { id: string; name: string; role: string };

const CHIDINMA: Actor = {
    id: mockAdminId(0),
    name: "Chidinma Eze",
    role: "Support Lead",
};
const IFEANYI: Actor = {
    id: mockAdminId(2),
    name: "Ifeanyi Okoro",
    role: "Operations Admin",
};
const HALIMA: Actor = {
    id: mockAdminId(3),
    name: "Halima Bello",
    role: "Support Lead",
};
/** Deactivated since. */
const NNEKA: Actor = {
    id: mockAdminId(6),
    name: "Nneka Obiora",
    role: "Operations Admin",
};

type Seed = {
    at: string;
    event: string;
    entity: string;
    entityName: string;
    entityId: string | null;
    actor: Actor;
    ipAddress: string;
    sessionId: string;
    userAgent: string;
    note?: string;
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
        actor: CHIDINMA,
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
        actor: IFEANYI,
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
        entityId: "a0000000-0000-4000-8000-000000000009",
        actor: HALIMA,
        ipAddress: "102.89.34.118",
        sessionId: "sess_c2905ea71b",
        userAgent: "Chrome 131 / Windows 11",
        note: "Left the company.",
        changes: [change("status", "ACTIVE", "DEACTIVATED")],
    },
    {
        at: "2026-12-26T09:30:00Z",
        event: "RENEWAL_EXTENDED",
        entity: "TENANT",
        entityName: "Bright Care Health Services",
        entityId: "TEN-1002",
        actor: CHIDINMA,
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
        actor: NNEKA,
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
        actor: IFEANYI,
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

// Newest first, as the endpoint returns them.
// ASSUMED: the event and entity codes. The contract types them as plain strings.
export const MOCK_AUDIT_LOG: readonly AuditRecord[] = Array.from(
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
                note: seed.note ?? null,
                changes: seed.changes,
            };
        }),
).flat();
