"use client";

import * as React from "react";

import type {
    AdminStatusChange,
    PlatformAdmin,
    PlatformAdminDetail,
} from "@/features/admins/types";

/*
 * STUB: this whole file stands in for the platform admin endpoints
 * (`/sys/admins/directory`, `/summary`, `/invites`, `/{id}/role` and
 * `/{id}/status`, spec 0028). Changes last until the page reloads.
 */

/** STUB: becomes the active roles from `GET /sys/roles`. */
export const ADMIN_ROLES_STUB = [
    { id: "stub-role-platform-owner", name: "Platform Owner" },
    { id: "stub-role-operations-admin", name: "Operations Admin" },
    { id: "stub-role-support-admin", name: "Support Admin" },
] as const;

export type AdminRoleId = (typeof ADMIN_ROLES_STUB)[number]["id"];

const [OWNER, OPERATIONS, SUPPORT] = ADMIN_ROLES_STUB; // STUB:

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

// STUB: the inviter on every sample admin.
const JOHN = {
    name: "John Akinola",
    avatarUrl: "/stub/admins/john-akinola.jpg",
};

/** STUB: one sample admin, from the few values that differ. */
function sample(
    number: number,
    fullName: string,
    role: { id: string; name: string },
    status: PlatformAdmin["status"],
    createdAt: string,
    more: { avatarUrl?: string; lastLoginAt?: string; sessions?: number } = {},
): PlatformAdminDetail {
    const code = String(number).padStart(5, "0");
    return {
        admin: {
            id: `stub-adm-${code}`,
            fullName,
            email: `${fullName.toLowerCase().replace(" ", ".")}@careconnect.com`,
            roleId: role.id,
            roleName: role.name,
            status,
            lastLoginAt: more.lastLoginAt ?? null,
            createdAt,
        },
        reference: `ADM-${code}`,
        avatarUrl: more.avatarUrl ?? null,
        mfaEnabled: status !== "INVITED",
        activeSessions: more.sessions ?? 0,
        invitedBy: JOHN,
    };
}

/** STUB: the Figma's people, newest first. */
export const PLATFORM_ADMINS_STUB: readonly PlatformAdminDetail[] = [
    sample(124, "Chidi Okonkwo", OPERATIONS, "ACTIVE", "2026-12-20T09:15:00Z", {
        lastLoginAt: "2026-12-23T08:40:00Z",
        sessions: 1,
    }),
    sample(123, "Sarah Eze", OWNER, "ACTIVE", "2026-11-27T10:00:00Z", {
        avatarUrl: "/stub/staff/sarah-eze.jpg",
        lastLoginAt: "2026-12-29T07:55:00Z",
        sessions: 2,
    }),
    sample(122, "Esther Taiwo", OPERATIONS, "INVITED", "2026-11-25T13:20:00Z", {
        avatarUrl: "/stub/staff/esther-taiwo.jpg",
    }),
    sample(121, "Sola Akinwale", SUPPORT, "SUSPENDED", "2026-11-11T11:05:00Z", {
        avatarUrl: "/stub/staff/sola-akinwale.jpg",
        lastLoginAt: "2026-12-02T15:10:00Z",
    }),
    sample(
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

let store: readonly PlatformAdminDetail[] = PLATFORM_ADMINS_STUB; // STUB: or []
const listeners = new Set<() => void>(); // STUB:

/** STUB: replaces every admin. Tests use it to start clean. */
export function setPlatformAdminsStub(next: readonly PlatformAdminDetail[]) {
    store = next;
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};
const read = () => store;

/** STUB: becomes the directory query, and the detail query for one admin. */
export function usePlatformAdminsStub() {
    return React.useSyncExternalStore(subscribe, read, read);
}

const wait = () => new Promise(resolve => setTimeout(resolve, 500)); // STUB:

const roleName = (id: string) =>
    ADMIN_ROLES_STUB.find(role => role.id === id)?.name ?? null; // STUB:

/** STUB: changes one admin's row, and any detail that goes with it. */
async function change(
    id: string,
    patch: Partial<PlatformAdmin>,
    more: Partial<Omit<PlatformAdminDetail, "admin">> = {},
) {
    await wait();
    setPlatformAdminsStub(
        store.map(detail =>
            detail.admin.id === id
                ? { ...detail, ...more, admin: { ...detail.admin, ...patch } }
                : detail,
        ),
    );
}

/** STUB: becomes `POST /sys/admins/invites`. */
export async function inviteAdminStub(
    input: { fullName: string; email: string; roleId: string },
    invitedBy: PlatformAdminDetail["invitedBy"],
) {
    await wait();
    const last = store.map(d => Number(d.reference.slice(4)));
    const code = String(Math.max(124, ...last) + 1).padStart(5, "0");
    setPlatformAdminsStub([
        {
            admin: {
                id: `stub-adm-${code}`,
                ...input,
                roleName: roleName(input.roleId),
                status: "INVITED",
                lastLoginAt: null,
                createdAt: new Date().toISOString(),
            },
            reference: `ADM-${code}`,
            avatarUrl: null,
            mfaEnabled: false,
            activeSessions: 0,
            invitedBy,
        },
        ...store,
    ]);
}

/** STUB: becomes `PUT /sys/admins/{userId}/role`. */
export function changeAdminRoleStub(id: string, roleId: string) {
    return change(id, { roleId, roleName: roleName(roleId) });
}

/** STUB: becomes `POST /sys/admins/{id}/status`, which signs them out at once. */
export function changeAdminStatusStub(id: string, status: AdminStatusChange) {
    return change(id, { status }, { activeSessions: 0 });
}

/** STUB: becomes `POST /sys/admins/invites/{inviteId}/resend`. */
export function resendInviteStub() {
    return wait();
}

/** STUB: the contract has no endpoint for this yet (spec 0028). */
export async function cancelInviteStub(id: string) {
    await wait();
    setPlatformAdminsStub(store.filter(detail => detail.admin.id !== id));
}
