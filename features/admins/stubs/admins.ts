"use client";

import * as React from "react";

import type {
    AdminStatusChange,
    PlatformAdmin,
    PlatformAdminDetail,
} from "@/features/admins/types";
import type { Portal } from "@/lib/api/types";

/*
 * STUB: this whole file stands in for the admin endpoints of both portals
 * (spec 0028): `/sys/admins/directory`, `/summary`, `/invites`, `/{id}/role`
 * and `/{id}/status` for the platform, `/tenant/admins`, `/invites` and
 * `/{id}/role` for a tenant. Each portal has its own list, so neither sees the
 * other's admins. Changes last until the page reloads.
 */

/** STUB: becomes the active roles from `GET /sys/roles` or `/tenant/roles`. */
export const ADMIN_ROLES_STUB = {
    PLATFORM: [
        { id: "stub-role-platform-owner", name: "Platform Owner" },
        { id: "stub-role-operations-admin", name: "Operations Admin" },
        { id: "stub-role-support-admin", name: "Support Admin" },
    ],
    TENANT: [
        { id: "stub-role-tenant-admin", name: "Tenant Admin" },
        { id: "stub-role-operations-manager", name: "Operations Manager" },
        { id: "stub-role-finance-manager", name: "Finance Manager" },
        { id: "stub-role-clinical-manager", name: "Clinical Manager" },
        { id: "stub-role-support-agent", name: "Support Agent" },
    ],
} as const satisfies Record<Portal, readonly { id: string; name: string }[]>;

const [OWNER, OPERATIONS, SUPPORT] = ADMIN_ROLES_STUB.PLATFORM; // STUB:
const [TENANT_ADMIN, OPS_MANAGER, FINANCE, CLINICAL, AGENT] =
    ADMIN_ROLES_STUB.TENANT; // STUB:

/** ASSUMED: the contract takes a free text reason; the Figma shows a list. */
export const SUSPENSION_REASONS = [
    "Expired certification",
    "Security concern",
    "Policy violation",
    "Under investigation",
    "Extended leave",
    "Other",
] as const;

export const DEACTIVATION_REASONS = [
    "Expired certification",
    "Left the organisation",
    "Role no longer needed",
    "Security concern",
    "Policy violation",
    "Other",
] as const;

// STUB: what every sample admin of a portal shares: id prefix, email and inviter.
const SAMPLE_BASE = {
    PLATFORM: {
        prefix: "stub-adm",
        domain: "careconnect.com",
        invitedBy: {
            name: "John Akinola",
            avatarUrl: "/stub/admins/john-akinola.jpg",
        },
    },
    TENANT: {
        prefix: "stub-tenant-adm",
        domain: "brightcare.com",
        invitedBy: {
            name: "Helen Adeyemi",
            avatarUrl: "/stub/admins/helen-adeyemi.jpg",
        },
    },
} as const;

/** STUB: one sample admin, from the few values that differ. */
function sample(
    portal: Portal,
    number: number,
    fullName: string,
    role: { id: string; name: string },
    status: PlatformAdmin["status"],
    createdAt: string,
    more: { avatarUrl?: string; lastLoginAt?: string; sessions?: number } = {},
): PlatformAdminDetail {
    const code = String(number).padStart(5, "0");
    const { prefix, domain, invitedBy } = SAMPLE_BASE[portal];
    return {
        admin: {
            id: `${prefix}-${code}`,
            adminId: `ADM-${code}`,
            avatarUrl: more.avatarUrl ?? null,
            fullName,
            email: `${fullName.toLowerCase().replace(" ", ".")}@${domain}`,
            roleId: role.id,
            roleName: role.name,
            status,
            lastLoginAt: more.lastLoginAt ?? null,
            createdAt,
        },
        reference: `ADM-${code}`,
        mfaEnabled: status !== "INVITED",
        activeSessions: more.sessions ?? 0,
        invitedBy,
    };
}

/** STUB: the platform Figma's people, newest first. */
export const PLATFORM_ADMINS_STUB: readonly PlatformAdminDetail[] = [
    sample(
        "PLATFORM",
        124,
        "Chidi Okonkwo",
        OPERATIONS,
        "ACTIVE",
        "2026-12-20T09:15:00Z",
        {
            lastLoginAt: "2026-12-23T08:40:00Z",
            sessions: 1,
        },
    ),
    sample(
        "PLATFORM",
        123,
        "Sarah Eze",
        OWNER,
        "ACTIVE",
        "2026-11-27T10:00:00Z",
        {
            avatarUrl: "/stub/staff/sarah-eze.jpg",
            lastLoginAt: "2026-12-29T07:55:00Z",
            sessions: 2,
        },
    ),
    sample(
        "PLATFORM",
        122,
        "Esther Taiwo",
        OPERATIONS,
        "INVITED",
        "2026-11-25T13:20:00Z",
        {
            avatarUrl: "/stub/staff/esther-taiwo.jpg",
        },
    ),
    sample(
        "PLATFORM",
        121,
        "Sola Akinwale",
        SUPPORT,
        "SUSPENDED",
        "2026-11-11T11:05:00Z",
        {
            avatarUrl: "/stub/staff/sola-akinwale.jpg",
            lastLoginAt: "2026-12-02T15:10:00Z",
        },
    ),
    sample(
        "PLATFORM",
        120,
        "Gbemi Olatunde",
        OPERATIONS,
        "ACTIVE",
        "2026-10-28T08:30:00Z",
        {
            avatarUrl: "/stub/admins/gbemi-olatunde.jpg",
            lastLoginAt: "2026-12-28T16:25:00Z",
            sessions: 1,
        },
    ),
    sample(
        "PLATFORM",
        119,
        "Nneka Obiora",
        SUPPORT,
        "DEACTIVATED",
        "2026-10-26T14:45:00Z",
        {
            avatarUrl: "/stub/staff/nneka-obiora.jpg",
            lastLoginAt: "2026-11-19T09:00:00Z",
        },
    ),
];

/** STUB: the tenant Figma's people (nodes 4642:173267 and 4642:173547), newest first. */
export const TENANT_ADMINS_STUB: readonly PlatformAdminDetail[] = [
    sample(
        "TENANT",
        124,
        "Chidi Okonkwo",
        OPS_MANAGER,
        "ACTIVE",
        "2026-12-20T09:15:00Z",
        {
            lastLoginAt: "2026-12-23T08:40:00Z",
            sessions: 1,
        },
    ),
    sample(
        "TENANT",
        123,
        "Sarah Eze",
        TENANT_ADMIN,
        "ACTIVE",
        "2026-11-27T10:00:00Z",
        {
            avatarUrl: "/stub/staff/sarah-eze.jpg",
            lastLoginAt: "2026-12-29T07:55:00Z",
            sessions: 2,
        },
    ),
    sample(
        "TENANT",
        122,
        "Esther Taiwo",
        OPS_MANAGER,
        "INVITED",
        "2026-11-25T13:20:00Z",
        {
            avatarUrl: "/stub/staff/esther-taiwo.jpg",
        },
    ),
    sample(
        "TENANT",
        121,
        "Sola Akinwale",
        FINANCE,
        "SUSPENDED",
        "2026-11-11T11:05:00Z",
        {
            avatarUrl: "/stub/staff/sola-akinwale.jpg",
            lastLoginAt: "2026-12-02T15:10:00Z",
        },
    ),
    sample(
        "TENANT",
        120,
        "Gbemi Olatunde",
        CLINICAL,
        "ACTIVE",
        "2026-10-28T08:30:00Z",
        {
            avatarUrl: "/stub/admins/gbemi-olatunde.jpg",
            lastLoginAt: "2026-12-28T16:25:00Z",
            sessions: 1,
        },
    ),
    sample(
        "TENANT",
        119,
        "Nneka Obiora",
        AGENT,
        "DEACTIVATED",
        "2026-10-26T14:45:00Z",
        {
            avatarUrl: "/stub/staff/nneka-obiora.jpg",
            lastLoginAt: "2026-11-19T09:00:00Z",
        },
    ),
];

// STUB: one list per portal; swap either for [] to see the empty state.
const store: Record<Portal, readonly PlatformAdminDetail[]> = {
    PLATFORM: PLATFORM_ADMINS_STUB,
    TENANT: TENANT_ADMINS_STUB,
};
const listeners = new Set<() => void>(); // STUB:

/** STUB: replaces every admin of one portal. Tests use it to start clean. */
export function setAdminsStub(
    portal: Portal,
    next: readonly PlatformAdminDetail[],
) {
    store[portal] = next;
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};

/** STUB: becomes the directory query, and the detail query for one admin. */
export function useAdminsStub(portal: Portal) {
    const read = () => store[portal];
    return React.useSyncExternalStore(subscribe, read, read);
}

const wait = () => new Promise(resolve => setTimeout(resolve, 500)); // STUB:

const roleName = (portal: Portal, id: string) =>
    ADMIN_ROLES_STUB[portal].find(role => role.id === id)?.name ?? null; // STUB:

/** STUB: changes one admin's row, and any detail that goes with it. */
async function change(
    portal: Portal,
    id: string,
    patch: Partial<PlatformAdmin>,
    more: Partial<Omit<PlatformAdminDetail, "admin">> = {},
) {
    await wait();
    setAdminsStub(
        portal,
        store[portal].map(detail =>
            detail.admin.id === id
                ? { ...detail, ...more, admin: { ...detail.admin, ...patch } }
                : detail,
        ),
    );
}

/** STUB: becomes `POST /sys/admins/invites` or `/tenant/admins/invites`. */
export async function inviteAdminStub(
    portal: Portal,
    input: { fullName: string; email: string; roleId: string },
    invitedBy: PlatformAdminDetail["invitedBy"],
) {
    await wait();
    const last = store[portal].map(d => Number(d.reference.slice(4)));
    const code = String(Math.max(124, ...last) + 1).padStart(5, "0");
    setAdminsStub(portal, [
        {
            admin: {
                id: `${SAMPLE_BASE[portal].prefix}-${code}`,
                adminId: `ADM-${code}`,
                avatarUrl: null,
                ...input,
                roleName: roleName(portal, input.roleId),
                status: "INVITED",
                lastLoginAt: null,
                createdAt: new Date().toISOString(),
            },
            reference: `ADM-${code}`,
            mfaEnabled: false,
            activeSessions: 0,
            invitedBy,
        },
        ...store[portal],
    ]);
}

/** STUB: becomes `PUT /sys/admins/{userId}/role` or the `/tenant` one. */
export function changeAdminRoleStub(
    portal: Portal,
    id: string,
    roleId: string,
) {
    return change(portal, id, { roleId, roleName: roleName(portal, roleId) });
}

/**
 * STUB: becomes `POST /sys/admins/{id}/status`, which signs them out at once.
 * ASSUMED: a tenant gets the same; the contract has no tenant endpoint yet.
 */
export function changeAdminStatusStub(
    portal: Portal,
    id: string,
    status: AdminStatusChange,
) {
    return change(portal, id, { status }, { activeSessions: 0 });
}

/** STUB: becomes `POST /sys/admins/invites/{inviteId}/resend` or the `/tenant` one. */
export function resendInviteStub() {
    return wait();
}

/** STUB: the contract has no endpoint for this yet (spec 0028). */
export async function cancelInviteStub(portal: Portal, id: string) {
    await wait();
    setAdminsStub(
        portal,
        store[portal].filter(detail => detail.admin.id !== id),
    );
}
