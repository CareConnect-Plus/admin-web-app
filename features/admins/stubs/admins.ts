"use client";

import * as React from "react";

import type {
    AdminStatusChange,
    PlatformAdmin,
    PlatformAdminDetail,
} from "@/features/admins/types";

/*
 * STUB: this whole file stands in for the tenant portal's admin endpoints
 * (spec 0028). The contract has `/tenant/admins`, `/invites` and
 * `/{userId}/role`, but no detail, summary, status or cancel invitation call,
 * so these screens stay on sample data. The platform portal uses the API.
 * Changes last until the page reloads.
 */

/** STUB: becomes the active roles from `GET /tenant/roles`. */
export const TENANT_ROLES_STUB = [
    { id: "stub-role-tenant-admin", name: "Tenant Admin" },
    { id: "stub-role-operations-manager", name: "Operations Manager" },
    { id: "stub-role-finance-manager", name: "Finance Manager" },
    { id: "stub-role-clinical-manager", name: "Clinical Manager" },
    { id: "stub-role-support-agent", name: "Support Agent" },
] as const;

const [TENANT_ADMIN, OPS_MANAGER, FINANCE, CLINICAL, AGENT] = TENANT_ROLES_STUB; // STUB:

const ID_PREFIX = "stub-tenant-adm"; // STUB:
// STUB: who invited every sample admin.
const INVITED_BY = {
    name: "Helen Adeyemi",
    email: null,
    avatarUrl: "/stub/admins/helen-adeyemi.jpg",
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
            id: `${ID_PREFIX}-${code}`,
            adminId: `ADM-${code}`,
            avatarUrl: more.avatarUrl ?? null,
            fullName,
            email: `${fullName.toLowerCase().replace(" ", ".")}@brightcare.com`,
            roleId: role.id,
            roleName: role.name,
            status,
            lastLoginAt: more.lastLoginAt ?? null,
            createdAt,
        },
        mfaEnabled: status !== "INVITED",
        activeSessions: more.sessions ?? 0,
        invitedBy: INVITED_BY,
        invitation: null,
        scheduledStatus: null,
    };
}

/** STUB: the tenant Figma's people (nodes 4642:173267 and 4642:173547), newest first. */
export const TENANT_ADMINS_STUB: readonly PlatformAdminDetail[] = [
    sample(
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
    sample(123, "Sarah Eze", TENANT_ADMIN, "ACTIVE", "2026-11-27T10:00:00Z", {
        avatarUrl: "/stub/staff/sarah-eze.jpg",
        lastLoginAt: "2026-12-29T07:55:00Z",
        sessions: 2,
    }),
    sample(
        122,
        "Esther Taiwo",
        OPS_MANAGER,
        "INVITED",
        "2026-11-25T13:20:00Z",
        {
            avatarUrl: "/stub/staff/esther-taiwo.jpg",
        },
    ),
    sample(121, "Sola Akinwale", FINANCE, "SUSPENDED", "2026-11-11T11:05:00Z", {
        avatarUrl: "/stub/staff/sola-akinwale.jpg",
        lastLoginAt: "2026-12-02T15:10:00Z",
    }),
    sample(120, "Gbemi Olatunde", CLINICAL, "ACTIVE", "2026-10-28T08:30:00Z", {
        avatarUrl: "/stub/admins/gbemi-olatunde.jpg",
        lastLoginAt: "2026-12-28T16:25:00Z",
        sessions: 1,
    }),
    sample(119, "Nneka Obiora", AGENT, "DEACTIVATED", "2026-10-26T14:45:00Z", {
        avatarUrl: "/stub/staff/nneka-obiora.jpg",
        lastLoginAt: "2026-11-19T09:00:00Z",
    }),
];

let admins = TENANT_ADMINS_STUB; // STUB: swap for [] to see the empty state.
const listeners = new Set<() => void>(); // STUB:

/** STUB: replaces every admin. Tests use it to start clean. */
export function setAdminsStub(next: readonly PlatformAdminDetail[]) {
    admins = next;
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};

/** STUB: becomes the list query, and the detail query for one admin. */
export function useAdminsStub() {
    const read = () => admins;
    return React.useSyncExternalStore(subscribe, read, read);
}

const wait = () => new Promise(resolve => setTimeout(resolve, 500)); // STUB:

const roleName = (id: string) =>
    TENANT_ROLES_STUB.find(role => role.id === id)?.name ?? null; // STUB:

/** STUB: changes one admin's row, and any detail that goes with it. */
async function change(
    id: string,
    patch: Partial<PlatformAdmin>,
    more: Partial<Omit<PlatformAdminDetail, "admin">> = {},
) {
    await wait();
    setAdminsStub(
        admins.map(detail =>
            detail.admin.id === id
                ? { ...detail, ...more, admin: { ...detail.admin, ...patch } }
                : detail,
        ),
    );
}

/** STUB: becomes `POST /tenant/admins/invites`. */
export async function inviteAdminStub(
    input: { fullName: string; email: string; roleId: string },
    inviter: string | undefined,
) {
    await wait();
    const last = admins.map(({ admin }) => Number(admin.adminId?.slice(4)));
    const code = String(Math.max(124, ...last) + 1).padStart(5, "0");
    setAdminsStub([
        {
            admin: {
                id: `${ID_PREFIX}-${code}`,
                adminId: `ADM-${code}`,
                avatarUrl: null,
                ...input,
                roleName: roleName(input.roleId),
                status: "INVITED",
                lastLoginAt: null,
                createdAt: new Date().toISOString(),
            },
            mfaEnabled: false,
            activeSessions: 0,
            invitedBy: inviter
                ? { name: inviter, email: null, avatarUrl: null }
                : null,
            invitation: null,
            scheduledStatus: null,
        },
        ...admins,
    ]);
}

/** STUB: becomes `PUT /tenant/admins/{userId}/role`. */
export function changeAdminRoleStub(id: string, roleId: string) {
    return change(id, { roleId, roleName: roleName(roleId) });
}

/** STUB: the tenant contract has no endpoint for this yet (spec 0028). */
export function changeAdminStatusStub(id: string, status: AdminStatusChange) {
    return change(id, { status }, { activeSessions: 0 });
}

/** STUB: becomes `POST /tenant/admins/invites/{inviteId}/resend`. */
export function resendInviteStub() {
    return wait();
}

/** STUB: the tenant contract has no endpoint for this yet (spec 0028). */
export async function cancelInviteStub(id: string) {
    await wait();
    setAdminsStub(admins.filter(({ admin }) => admin.id !== id));
}
