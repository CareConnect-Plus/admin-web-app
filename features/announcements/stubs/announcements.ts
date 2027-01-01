import * as React from "react";

import type {
    Announcement,
    AnnouncementInput,
} from "@/features/announcements/types";
import { PLANS_STUB } from "@/features/plans/stubs/plans";

/*
 * STUB: platform announcements until the `/sys/announcements` endpoints can be
 * used. Shapes follow the wire schemas and rows follow the Figma (nodes
 * 4604:122092 and 4604:121948). Replace this module with the queries and
 * mutations. The list and the detail page share one store, so a change on one
 * shows on the other until the page reloads.
 *
 * To see the empty screen (node 4604:122029), start the store with
 * EMPTY_ANNOUNCEMENTS_STUB.
 */

/** STUB: becomes the plan list query. The value is the plan code. */
export const PLAN_OPTIONS_STUB = PLANS_STUB.map(plan => ({
    value: plan.code ?? plan.id,
    label: plan.name,
}));

/** STUB: becomes the tenant list query. The value is the organisation id. */
export const TENANT_OPTIONS_STUB = [
    { value: "stub-Ten-1005", label: "Lagos HomeCare Specialists" }, // STUB:
    { value: "stub-Ten-1004", label: "Abuja Nursing Group" }, // STUB:
    { value: "stub-Ten-1003", label: "HavenCare Services" }, // STUB:
    { value: "stub-Ten-1002", label: "Bright Care" }, // STUB:
    { value: "stub-Ten-1001", label: "Grace Specialist Care" }, // STUB:
];

const AMINA = ["Amina Okafor", "Platform owner"] as const; // STUB:
const CHINEDU = ["Chinedu Eze", "Operations admin"] as const; // STUB:

/** STUB: the backend writes this label. */
function audienceLabel(
    audience: Announcement["audience"],
    ids: readonly string[],
) {
    if (!audience) return null;
    if (audience === "ALL") return "All tenants";
    if (audience === "TENANTS") {
        return `${ids.length} specific tenant${ids.length === 1 ? "" : "s"}`;
    }
    const names = ids.map(
        id => PLAN_OPTIONS_STUB.find(plan => plan.value === id)?.label ?? id,
    );
    return `${names.length === 1 ? "Plan" : "Plans"}: ${names.join(", ")}`;
}

function announcement(
    number: number,
    [createdByName, createdByRole]: readonly [string, string],
    fields: Pick<Announcement, "title" | "status" | "createdAt"> &
        Partial<Announcement>,
): Announcement {
    const { audience = "ALL", audienceIds = [] } = fields;
    return {
        id: `stub-announcement-${number}`,
        reference: `ANN-${number}`,
        body: null,
        delivery: "BOTH",
        scheduledFor: null,
        sentAt: null,
        organisationsReached: null,
        adminsReached: null,
        createdByName,
        createdByRole,
        ...fields,
        audience,
        audienceIds,
        audienceLabel: audienceLabel(audience, audienceIds),
    };
}

export const ANNOUNCEMENTS_STUB: readonly Announcement[] = [
    // STUB:
    announcement(106, AMINA, {
        title: "Scheduled Maintenance: Database Migration (Jan 5)",
        body: "We will perform a routine database migration on Jan 05 2027 between 01:00 UTC and 02:30 UTC (02:00 – 03:30 WAT). Tenant portals will be in read-only mode during this window.",
        status: "SCHEDULED",
        scheduledFor: "2027-01-05T13:00:00Z",
        createdAt: "2026-12-28T15:42:00Z",
    }),
    announcement(105, CHINEDU, {
        title: "NDPR 2026 Compliance Policy Update",
        body: "Our data protection policy now reflects the 2026 NDPR guidance. Please review the changes with your team.",
        status: "SENT",
        sentAt: "2026-12-28T11:18:00Z",
        createdAt: "2026-12-28T11:18:00Z",
    }),
    announcement(104, ["Esther Taiwo", "Operations admin"], {
        title: "New Feature: AI-Assisted Rota Scheduling",
        body: "Enterprise tenants can now build a weekly rota with suggested carers for each visit.",
        audience: "PLANS",
        audienceIds: ["ENTERPRISE"],
        delivery: "IN_APP",
        status: "SENT",
        sentAt: "2026-12-27T16:05:00Z",
        createdAt: "2026-12-27T16:05:00Z",
    }),
    announcement(103, AMINA, {
        title: "eMAR Offline Sync Patch v4.2",
        body: "This patch fixes medication records that were slow to sync after a carer came back online.",
        audience: "TENANTS",
        audienceIds: ["stub-Ten-1005", "stub-Ten-1002"],
        delivery: "EMAIL",
        status: "SENT",
        sentAt: "2026-12-26T09:30:00Z",
        createdAt: "2026-12-26T09:30:00Z",
    }),
    announcement(102, ["Dr. Zainab Musa", "Operations admin"], {
        title: "Upcoming Billing Portal Upgrade",
        body: "The billing portal gets a new look this month. Your invoices and payment details stay the same.",
        audience: "PLANS",
        audienceIds: ["STARTER"],
        status: "SCHEDULED",
        scheduledFor: "2027-01-12T08:00:00Z",
        createdAt: "2026-12-24T14:12:00Z",
    }),
    announcement(101, CHINEDU, {
        title: "Q1 Platform Roadmap Webinar Invite",
        body: "Join us for a look at what we are building in the first quarter.",
        audience: "PLANS",
        audienceIds: ["PROFESSIONAL"],
        delivery: "EMAIL",
        status: "DRAFT",
        createdAt: "2026-12-19T10:04:00Z",
    }),
];

/** STUB: before anything is written. */
export const EMPTY_ANNOUNCEMENTS_STUB: readonly Announcement[] = [];

let store: readonly Announcement[] = ANNOUNCEMENTS_STUB; // STUB: or EMPTY_ANNOUNCEMENTS_STUB
const listeners = new Set<() => void>(); // STUB:

/** STUB: replaces every announcement. Tests use it to start clean. */
export function setAnnouncementsStub(next: readonly Announcement[]) {
    store = next;
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};
const read = () => store;

/** STUB: becomes the announcements query, and the detail query for one. */
export function useAnnouncementsStub() {
    return React.useSyncExternalStore(subscribe, read, read);
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const STATUS_AFTER = {
    DRAFT: "DRAFT",
    SEND: "SENT",
    SCHEDULE: "SCHEDULED",
} as const;

/**
 * STUB: becomes `POST /sys/announcements`, or `PUT /sys/announcements/{id}`
 * when `id` is given.
 */
export async function saveAnnouncementStub(
    id: string | null,
    { action, ...input }: AnnouncementInput,
    author: { name: string | null; role: string | null },
) {
    await wait(600);
    const now = new Date().toISOString();
    const changes = {
        title: input.title,
        body: input.body || null,
        delivery: input.delivery,
        audience: input.audience,
        audienceIds: input.audienceIds,
        audienceLabel: audienceLabel(input.audience, input.audienceIds),
        status: STATUS_AFTER[action],
        scheduledFor: input.scheduledFor ?? null,
        sentAt: action === "SEND" ? now : null,
    };
    if (id) {
        setAnnouncementsStub(
            store.map(a => (a.id === id ? { ...a, ...changes } : a)),
        );
        return;
    }
    const number =
        Math.max(100, ...store.map(a => Number(a.reference.slice(4)))) + 1;
    setAnnouncementsStub([
        {
            ...changes,
            id: `stub-announcement-${number}`,
            reference: `ANN-${number}`,
            organisationsReached: null,
            adminsReached: null,
            createdByName: author.name,
            createdByRole: author.role,
            createdAt: now,
        },
        ...store,
    ]);
}

/** STUB: becomes `POST /sys/announcements/{id}/cancel`. */
export async function cancelAnnouncementStub(id: string) {
    await wait(600);
    setAnnouncementsStub(
        store.map(a => (a.id === id ? { ...a, status: "CANCELLED" } : a)),
    );
}
