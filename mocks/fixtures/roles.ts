import {
    MODULE_LABELS,
    PLATFORM_MODULES,
    TENANT_MODULES,
    type ModuleKey,
} from "@/features/permissions/modules";
import type { ModulePermission, RoleDetail } from "@/features/roles/types";
import type { Portal } from "@/lib/api/types";

/*
 * Seed roles for the mock store (spec 0006 AC-18). Typed as `RoleDetail`,
 * which spec 0005 builds from the wire `Schema<"RoleDetail">`, so `tsc`
 * catches drift from the snapshot. Fixture data only, never real people.
 */

type Grant = [module: ModuleKey, levels: "r" | "rw" | "rwc"];

function permissions(
    modules: readonly ModuleKey[],
    grants: readonly Grant[],
): ModulePermission[] {
    return modules.map(module => {
        const levels = grants.find(([m]) => m === module)?.[1] ?? "";
        return {
            module,
            label: MODULE_LABELS[module],
            read: levels.includes("r"),
            write: levels.includes("w"),
            configure: levels.includes("c"),
        };
    });
}

const all = (modules: readonly ModuleKey[]): Grant[] =>
    modules.map(module => [module, "rwc"]);

const MODIFIED_BY = {
    name: "Stub Platform Owner",
    email: "platform@careconnect.test",
};

function role(
    n: number,
    portal: Portal,
    name: string,
    description: string,
    isSystem: boolean,
    grants: readonly Grant[],
    count: number,
): RoleDetail {
    const modules = portal === "PLATFORM" ? PLATFORM_MODULES : TENANT_MODULES;
    return {
        id: `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
        name,
        description,
        status: "ACTIVE",
        isSystem,
        editable: !isSystem,
        deletable: !isSystem,
        createdAt: "2026-01-05T09:00:00Z",
        lastModifiedAt: "2026-11-20T14:30:00Z",
        lastModifiedBy: MODIFIED_BY,
        adminsAssigned: { count, preview: [] },
        permissions: permissions(modules, grants),
    };
}

export function seedRoles(): Record<Portal, RoleDetail[]> {
    return {
        PLATFORM: [
            role(
                1,
                "PLATFORM",
                "Platform Owner",
                "Full access to the platform portal.",
                true,
                all(PLATFORM_MODULES),
                1,
            ),
            role(
                2,
                "PLATFORM",
                "Support Lead",
                "Handles escalations and watches platform health.",
                false,
                [
                    ["SUPPORT_ESCALATION", "rw"],
                    ["PLATFORM_MONITORING", "r"],
                    ["TENANT_MANAGEMENT", "r"],
                ],
                3,
            ),
            role(
                3,
                "PLATFORM",
                "Billing Analyst",
                "Reviews subscriptions and invoices.",
                false,
                [
                    ["SUBSCRIPTION_BILLING", "rw"],
                    ["TENANT_MANAGEMENT", "r"],
                ],
                2,
            ),
        ],
        TENANT: [
            role(
                11,
                "TENANT",
                "Tenant Admin",
                "Full access to this organisation.",
                true,
                all(TENANT_MODULES),
                1,
            ),
            role(
                12,
                "TENANT",
                "Clinical Manager",
                "Runs clinical care and visits.",
                false,
                [
                    ["CLINICAL_MANAGEMENT", "rw"],
                    ["VISIT_OPERATIONS", "rw"],
                    ["CARE_STAFF", "r"],
                    ["REPORTS_ANALYTICS", "r"],
                ],
                4,
            ),
            role(
                13,
                "TENANT",
                "KYC Officer",
                "Checks care staff documents.",
                false,
                [["CARE_STAFF", "rw"]],
                2,
            ),
        ],
    };
}
