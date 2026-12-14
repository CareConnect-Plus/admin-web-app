import { describe, expect, it } from "vitest";

import { toAdminUser } from "@/features/auth/toAdminUser";
import type { Me } from "@/features/auth/types";
import { ROLES_CONFIGURE } from "@/features/roles/status";
import { stubMe } from "@/mocks/fixtures/stubMe";

import { builtInTenantGrants } from "./builtInRole";

// covers: spec 0009 AC-1 (derived grants for the active built in tenant role),
// AC-2 (every other caller gets none), AC-10 (role writes still need configure)

const DERIVED = [
    "ACCESS_MANAGEMENT.read",
    "ACCESS_MANAGEMENT.write",
    "ACCESS_MANAGEMENT.configure",
    "SYSTEM_CONFIGURATION.read",
    "SYSTEM_CONFIGURATION.write",
    "SYSTEM_CONFIGURATION.configure",
] as const;

describe("builtInTenantGrants", () => {
    it("grants access and configuration to the active built in tenant role", () => {
        expect(builtInTenantGrants(stubMe("anyone@careconnect.test"))).toEqual(
            DERIVED,
        );
    });

    it("grants nothing to a platform admin, even the Platform Owner", () => {
        expect(
            builtInTenantGrants(stubMe("platform@careconnect.test")),
        ).toEqual([]);
    });

    it("grants nothing to a tenant custom role", () => {
        expect(builtInTenantGrants(stubMe("finance@careconnect.test"))).toEqual(
            [],
        );
    });

    it("grants nothing while the built in tenant role is inactive", () => {
        const base = stubMe("anyone@careconnect.test");
        const me: Me = {
            ...base,
            assignedRole: { ...base.assignedRole, status: "INACTIVE" },
        };

        expect(builtInTenantGrants(me)).toEqual([]);
        // covers: AC-2 (and through toAdminUser, so the guard denies settings)
        expect(toAdminUser(me).permissions).not.toContain(
            "ACCESS_MANAGEMENT.read",
        );
    });

    it("grants nothing when the role is missing, so unknown values deny", () => {
        const base = stubMe("anyone@careconnect.test");
        const me = {
            ...base,
            assignedRole: undefined,
        } as unknown as Me;

        expect(builtInTenantGrants(me)).toEqual([]);
    });
});

describe("toAdminUser with the built in tenant role", () => {
    it("appends the derived grants with no duplicates", () => {
        const base = stubMe("anyone@careconnect.test");
        const me: Me = {
            ...base,
            permissions: [
                ...base.permissions,
                {
                    module: "ACCESS_MANAGEMENT",
                    label: "Access Management",
                    read: true,
                    write: false,
                    configure: false,
                },
            ],
        };

        const permissions = toAdminUser(me).permissions;

        expect(
            permissions.filter(p => p === "ACCESS_MANAGEMENT.read"),
        ).toHaveLength(1);
        expect(permissions).toHaveLength(39);
    });

    it("grants exactly the matrix rows to a custom tenant role", () => {
        const base = stubMe("finance@careconnect.test");
        const me: Me = {
            ...base,
            permissions: [
                {
                    module: "ACCESS_MANAGEMENT",
                    label: "Access Management",
                    read: true,
                    write: true,
                    configure: false,
                },
            ],
        };

        expect(toAdminUser(me).permissions).toEqual([
            "ACCESS_MANAGEMENT.read",
            "ACCESS_MANAGEMENT.write",
        ]);
    });

    it("meets the role write permission through the derived grants", () => {
        const admin = toAdminUser(stubMe("anyone@careconnect.test"));

        expect(admin.permissions).toContain(ROLES_CONFIGURE);
    });
});
