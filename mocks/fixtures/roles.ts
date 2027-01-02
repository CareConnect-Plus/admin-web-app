import type {
    AssignedUser,
    ModulePermission,
    PermissionModule,
    RoleDetail,
} from "@/features/roles/types";
import type { Portal } from "@/lib/api/types";

/*
 * Seed roles for the mock store (spec 0006 AC-18, spec 0007 AC-20). Typed as
 * `RoleDetail`, which spec 0005 builds from the wire `Schema<"RoleDetail">`,
 * so `tsc` catches drift from the snapshot. Fixture data only, never real
 * people.
 */

/**
 * What `GET /roles/modules` answers per portal, in the server's order. The
 * platform list is confirmed on the live server. The tenant list is the
 * Figma's eleven rows; its keys match the wire's module enum, its labels are
 * ASSUMED.
 */
export const MOCK_MODULES: Record<Portal, readonly PermissionModule[]> = {
    PLATFORM: [
        { key: "TENANT_MANAGEMENT", label: "Tenant Management" },
        { key: "SUBSCRIPTION_BILLING", label: "Subscription & Billing" },
        { key: "PLATFORM_MONITORING", label: "Platform Monitoring" },
        { key: "ACCESS_MANAGEMENT", label: "Access Management" },
        { key: "SYSTEM_CONFIGURATION", label: "System Configuration" },
        { key: "SUPPORT_ESCALATION", label: "Support & Escalation" },
    ],
    TENANT: [
        { key: "DASHBOARD", label: "Dashboard" }, // ASSUMED: tenant module label
        { key: "CARE_STAFF", label: "Care & Staff" },
        { key: "PATIENT_CARE", label: "Patient & Care" }, // ASSUMED: tenant module label
        { key: "VISITS_OPERATIONS", label: "Visits & Operations" },
        { key: "CLINICAL_MANAGEMENT", label: "Clinical Management" }, // ASSUMED: tenant module label
        { key: "FINANCE", label: "Finance" }, // ASSUMED: tenant module label
        { key: "TRAINING_LMS", label: "Training & LMS" }, // ASSUMED: tenant module label
        { key: "COMPLIANCE", label: "Compliance" }, // ASSUMED: tenant module label
        { key: "COMMUNICATION", label: "Communication" }, // ASSUMED: tenant module label
        { key: "REPORTS_ANALYTICS", label: "Reports & Analytics" }, // ASSUMED: tenant module label
        { key: "SUPPORT", label: "Support" }, // ASSUMED: tenant module label
    ],
};

/** The label the mock server gives a module key, or the key itself. */
export function mockModuleLabel(portal: Portal, key: string): string {
    return (
        MOCK_MODULES[portal].find(module => module.key === key)?.label ?? key
    );
}

type Grant = [module: string, levels: "r" | "rw" | "rwc"];

function permissions(
    portal: Portal,
    grants: readonly Grant[],
): ModulePermission[] {
    return MOCK_MODULES[portal].map(({ key, label }) => {
        const levels = grants.find(([m]) => m === key)?.[1] ?? "";
        return {
            module: key,
            label,
            read: levels.includes("r"),
            write: levels.includes("w"),
            configure: levels.includes("c"),
        };
    });
}

const all = (portal: Portal): Grant[] =>
    MOCK_MODULES[portal].map(({ key }) => [key, "rwc"]);

const MODIFIED_BY = {
    name: "Stub Platform Owner",
    email: "platform@careconnect.test",
};

/** Names for holders beyond the named ones, so every dialog row has a person. */
const EXTRA_NAMES = [
    "Halima Sani",
    "Femi Ojo",
    "Grace Etim",
    "Kunle Ajayi",
    "Rita Obi",
];

/** Fixture admins holding role `n`. Initials only (no image). */
function holdersOf(n: number, names: readonly string[]): AssignedUser[] {
    return names.map((fullName, i) => ({
        userId: `30000000-0000-4000-8000-${String(n * 10 + i).padStart(12, "0")}`,
        fullName,
        email: `${fullName.split(" ")[0].toLowerCase()}@careconnect.test`,
        // STUB: every fourth holder is invited, so the dialog shows both tones.
        accountStatus: i % 4 === 3 ? "INVITED" : "ACTIVE",
        avatarUrl: null,
        assignedAt: `2026-10-${String(1 + i).padStart(2, "0")}T09:00:00Z`,
    }));
}

type RoleSeed = {
    name: string;
    description: string;
    isSystem?: boolean;
    status?: RoleDetail["status"];
    grants: readonly Grant[];
    /** Admins holding the role; the first three show as avatars. */
    holders?: readonly string[];
    /** Holders beyond the named ones. */
    extraHolders?: number;
    modifiedBy?: RoleDetail["lastModifiedBy"];
    modifiedAt?: string;
};

type Seeded = { role: RoleDetail; users: AssignedUser[] };

function role(n: number, portal: Portal, seed: RoleSeed): Seeded {
    const isSystem = seed.isSystem ?? false;
    const names = [
        ...(seed.holders ?? []),
        ...EXTRA_NAMES.slice(0, seed.extraHolders ?? 0),
    ];
    const users = holdersOf(n, names);
    return {
        role: {
            id: `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
            name: seed.name,
            description: seed.description,
            status: seed.status ?? "ACTIVE",
            isSystem,
            editable: !isSystem,
            deletable: !isSystem,
            createdAt: "2026-01-05T09:00:00Z",
            lastModifiedAt: seed.modifiedAt ?? "2026-11-20T14:30:00Z",
            lastModifiedBy:
                seed.modifiedBy === undefined ? MODIFIED_BY : seed.modifiedBy,
            adminsAssigned: {
                count: users.length,
                preview: users
                    .slice(0, 3)
                    .map(({ userId, fullName, email, avatarUrl }) => ({
                        userId,
                        fullName,
                        email,
                        avatarUrl,
                    })),
            },
            permissions: permissions(portal, seed.grants),
        },
        users,
    };
}

function seedAll(): Record<Portal, Seeded[]> {
    return {
        PLATFORM: [
            role(1, "PLATFORM", {
                name: "Platform Owner",
                description:
                    "Full access to all platform features and settings.",
                isSystem: true,
                grants: all("PLATFORM"),
                holders: ["Ikenna Onyekachi"],
                modifiedAt: "2026-11-18T10:00:00Z",
            }),
            role(2, "PLATFORM", {
                name: "Operations Admin",
                description: "Manages tenants, subscriptions, and billing.",
                grants: [
                    ["TENANT_MANAGEMENT", "rw"],
                    ["SUBSCRIPTION_BILLING", "rw"],
                    ["PLATFORM_MONITORING", "r"],
                ],
                holders: ["Seun Adesanya", "Ola Rotimi", "Bisi Ade"],
                extraHolders: 1,
                modifiedAt: "2026-11-17T10:00:00Z",
            }),
            role(3, "PLATFORM", {
                name: "Support Admin",
                description: "Manages escalated support tickets.",
                status: "INACTIVE",
                grants: [["SUPPORT_ESCALATION", "rw"]],
                holders: ["Emeka Okafor", "Kate Morrison"],
                modifiedAt: "2026-11-16T10:00:00Z",
            }),
            role(4, "PLATFORM", {
                name: "Support Lead",
                description: "Handles escalations and watches platform health.",
                grants: [
                    ["SUPPORT_ESCALATION", "rw"],
                    ["PLATFORM_MONITORING", "r"],
                    ["TENANT_MANAGEMENT", "r"],
                ],
                holders: ["Ada Obi", "Tunde Bello", "Ngozi Eze"],
                modifiedBy: null,
            }),
            role(5, "PLATFORM", {
                name: "Billing Analyst",
                description: "Reviews subscriptions and invoices.",
                grants: [
                    ["SUBSCRIPTION_BILLING", "rw"],
                    ["TENANT_MANAGEMENT", "r"],
                ],
            }),
            // The role `access@careconnect.test` holds: the mock `/auth/me`
            // reads its matrix, so self lockout can be tried (AC-17).
            role(6, "PLATFORM", {
                name: "Access Admin",
                description: "Manages admin roles and access settings.",
                grants: [
                    ["ACCESS_MANAGEMENT", "rwc"],
                    ["PLATFORM_MONITORING", "r"],
                ],
                holders: ["Stub Access Admin"],
                modifiedAt: "2026-11-15T10:00:00Z",
            }),
        ],
        TENANT: [
            role(11, "TENANT", {
                name: "Tenant Admin",
                description: "Full access to all tenant modules and settings",
                isSystem: true,
                grants: all("TENANT"),
                holders: ["Adekola Adesanya"],
            }),
            role(12, "TENANT", {
                name: "Clinical Manager",
                description: "Runs clinical care and visits.",
                grants: [
                    // ASSUMED: signing off incidents needs Configure, so this role has it.
                    ["CLINICAL_MANAGEMENT", "rwc"],
                    ["VISITS_OPERATIONS", "rw"],
                    ["CARE_STAFF", "r"],
                    ["REPORTS_ANALYTICS", "r"],
                ],
                holders: ["Funke Alade", "Chidi Nwosu", "Amaka Udo"],
                extraHolders: 1,
            }),
            role(13, "TENANT", {
                name: "KYC Officer",
                description: "Checks care staff documents.",
                grants: [["CARE_STAFF", "rw"]],
                holders: ["Yemi Lawal", "Zainab Musa"],
            }),
            role(14, "TENANT", {
                name: "Finance Officer",
                description: "Runs payroll and reviews payouts.",
                status: "INACTIVE",
                grants: [["FINANCE", "rw"]],
            }),
        ],
    };
}

/** The seed roles plus who holds each one, keyed by role id. */
export function seedRolesAndUsers(): {
    roles: Record<Portal, RoleDetail[]>;
    roleUsers: Record<string, AssignedUser[]>;
} {
    const seeded = seedAll();
    const everyRole = [...seeded.PLATFORM, ...seeded.TENANT];
    return {
        roles: {
            PLATFORM: seeded.PLATFORM.map(s => s.role),
            TENANT: seeded.TENANT.map(s => s.role),
        },
        roleUsers: Object.fromEntries(everyRole.map(s => [s.role.id, s.users])),
    };
}
