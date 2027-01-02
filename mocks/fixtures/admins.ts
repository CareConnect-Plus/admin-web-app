import type {
    PlatformAdmin,
    PlatformAdminDetail,
} from "@/features/admins/types";

/*
 * STUB: made up platform admins for the mock `admins` group (spec 0028), newest
 * first. The active ones also take escalated tickets (spec 0027). Fixture data
 * only, never real people.
 */

const id = (group: number, n: number) =>
    `${group}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const mockAdminId = (n: number) => id(8, 30_000 + n);
/** The ids `fixtures/roles.ts` gives the platform's roles. */
export const MOCK_ROLE_IDS = {
    owner: id(2, 1),
    operations: id(2, 2),
    /** Inactive. */
    supportAdmin: id(2, 3),
    supportLead: id(2, 4),
} as const;

const INVITED_BY = {
    name: "Stub Platform Owner",
    email: "platform@careconnect.test",
    avatarUrl: null,
};
/** How long an invitation lasts. */
export const INVITE_HOURS = 72;
export const mockInvitation = (sentAt = Date.now()) => {
    const expires = sentAt + INVITE_HOURS * 3_600_000;
    return {
        id: crypto.randomUUID(),
        sentAt: new Date(sentAt).toISOString(),
        expiresAt: new Date(expires).toISOString(),
        expired: expires <= Date.now(),
    };
};

export function mockAdmin(
    n: number,
    fullName: string,
    more: Partial<PlatformAdmin> = {},
): PlatformAdminDetail {
    const admin: PlatformAdmin = {
        id: mockAdminId(n),
        adminId: `ADM-${String(n + 1).padStart(5, "0")}`,
        fullName,
        email: `${fullName.toLowerCase().replace(" ", ".")}@careconnect.test`,
        avatarUrl: null,
        roleId: MOCK_ROLE_IDS.supportLead,
        roleName: "Support Lead",
        status: "ACTIVE",
        lastLoginAt: null,
        createdAt: "2026-10-01T09:00:00Z",
        ...more,
    };
    const invited = admin.status === "INVITED";
    return {
        admin,
        invitedBy: INVITED_BY,
        mfaEnabled: !invited,
        activeSessions: admin.status === "ACTIVE" && admin.lastLoginAt ? 1 : 0,
        invitation: invited ? mockInvitation() : null,
        scheduledStatus: null,
    };
}

const OPERATIONS = {
    roleId: MOCK_ROLE_IDS.operations,
    roleName: "Operations Admin",
};

export const seedAdmins = (): PlatformAdminDetail[] => [
    mockAdmin(6, "Nneka Obiora", {
        ...OPERATIONS,
        status: "DEACTIVATED",
        createdAt: "2026-12-20T09:15:00Z",
        lastLoginAt: "2026-12-22T09:00:00Z",
    }),
    mockAdmin(5, "Ruth Danladi", {
        status: "INVITED",
        createdAt: "2026-12-12T13:20:00Z",
    }),
    mockAdmin(4, "Tobi Adewale", {
        roleId: MOCK_ROLE_IDS.supportAdmin,
        roleName: "Support Admin",
        status: "SUSPENDED",
        createdAt: "2026-11-25T11:05:00Z",
        lastLoginAt: "2026-12-02T15:10:00Z",
    }),
    mockAdmin(3, "Halima Bello", { createdAt: "2026-11-11T08:30:00Z" }),
    mockAdmin(2, "Ifeanyi Okoro", {
        ...OPERATIONS,
        lastLoginAt: "2026-12-23T08:40:00Z",
    }),
    mockAdmin(1, "Kemi Balogun"),
    mockAdmin(0, "Chidinma Eze"),
];
