import { describe, expect, expectTypeOf, it, vi } from "vitest";

import type { Me } from "@/features/auth/types";
import { resetUnknownModuleWarnings } from "@/features/permissions/flatten";
import type { Schema } from "@/lib/api/types";

import { getMockStore } from "@/mocks/store";

import { stubAdminUser, stubMe } from "./stubMe";
import { toAdminUser } from "@/features/auth/toAdminUser";

// covers: spec 0005 AC-10 (toAdminUser), AC-13 (stub fixture roles)

describe("toAdminUser", () => {
    it("builds the admin from Me, with the role and flattened permissions", () => {
        const me = stubMe("kyc@careconnect.test");
        expect(toAdminUser(me)).toEqual({
            id: me.id,
            email: "kyc@careconnect.test",
            fullName: "Stub KYC Officer",
            avatarUrl: null,
            portal: "TENANT",
            tenantSlug: "brightcare",
            organisationName: "Bright Care",
            sessionId: "SES-STUB0004",
            role: me.assignedRole,
            permissions: ["CARE_STAFF.read", "CARE_STAFF.write"],
            canManageAccess: false,
        });
    });

    it("carries the photo, and reads a missing one as none (spec 0033 AC-1)", () => {
        const me = stubMe("kyc@careconnect.test");
        const avatarUrl = "https://x.test/kyc.png";
        expect(toAdminUser({ ...me, avatarUrl }).avatarUrl).toBe(avatarUrl);
        expect(
            toAdminUser({ ...me, avatarUrl: undefined } as never).avatarUrl,
        ).toBeNull();
    });

    it("does not store the legacy role string", () => {
        const admin = toAdminUser(stubMe("kyc@careconnect.test"));
        expect(JSON.stringify(admin)).not.toContain("ROLE_TENANT_ADMIN");
    });

    it("grants nothing for a module the app does not know", () => {
        resetUnknownModuleWarnings();
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const me: Me = {
            ...stubMe("kyc@careconnect.test"),
            permissions: [
                {
                    // A key the wire enum does not list yet.
                    module: "BILLING_V2" as never,
                    label: "Billing v2",
                    read: true,
                    write: true,
                    configure: true,
                },
                {
                    module: "CARE_STAFF",
                    label: "Care & Staff",
                    read: true,
                    write: false,
                    configure: false,
                },
            ],
        };

        const admin = toAdminUser(me);

        expect(admin.permissions).toEqual(["CARE_STAFF.read"]);
        warn.mockRestore();
    });

    it("grants nothing for a module with every flag off", () => {
        const me: Me = {
            ...stubMe("kyc@careconnect.test"),
            permissions: [
                {
                    module: "FINANCE",
                    label: "Finance",
                    read: false,
                    write: false,
                    configure: false,
                },
            ],
        };

        expect(toAdminUser(me).permissions).toEqual([]);
    });

    it("passes a null tenant slug through for the Platform Owner", () => {
        const admin = toAdminUser(stubMe("platform@careconnect.test"));

        expect(admin.tenantSlug).toBeNull();
        expect(admin.portal).toBe("PLATFORM");
        expect(admin.permissions).toContain("TENANT_MANAGEMENT.configure");
    });

    it("keeps Me's keys in step with the wire", () => {
        expectTypeOf<keyof Me>().toEqualTypeOf<keyof Schema<"MeResponse">>();
        expect(true).toBe(true);
    });
});

describe("stubMe", () => {
    /** The fixture id, or the mock store's role id when an editable role matches. */
    const fixtureRole = (n: number) =>
        `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    const storeRole = (n: number) =>
        `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    const rows: [string, string, string, number, string][] = [
        [
            "platform@careconnect.test",
            "PLATFORM",
            "Platform Owner",
            1,
            fixtureRole(1),
        ],
        [
            "clinical@careconnect.test",
            "TENANT",
            "Clinical Manager",
            2,
            storeRole(12),
        ],
        [
            "finance@careconnect.test",
            "TENANT",
            "Finance Manager",
            3,
            fixtureRole(3),
        ],
        ["kyc@careconnect.test", "TENANT", "KYC Officer", 4, storeRole(13)],
        [
            "supervisors@careconnect.test",
            "TENANT",
            "Supervisor Manager",
            5,
            fixtureRole(5),
        ],
        [
            "support@careconnect.test",
            "TENANT",
            "Support Agent",
            6,
            fixtureRole(6),
        ],
        [
            "readonly@careconnect.test",
            "TENANT",
            "Read Only Viewer",
            7,
            fixtureRole(7),
        ],
        [
            "access@careconnect.test",
            "PLATFORM",
            "Access Admin",
            8,
            storeRole(6),
        ],
        [
            "viewer@careconnect.test",
            "PLATFORM",
            "Access Viewer",
            9,
            fixtureRole(9),
        ],
        [
            "auditor@careconnect.test",
            "PLATFORM",
            "Access Auditor",
            10,
            fixtureRole(10),
        ],
        [
            "someone@careconnect.test",
            "TENANT",
            "Tenant Admin",
            11,
            fixtureRole(11),
        ],
    ];

    for (const [email, portal, roleName, n, roleId] of rows) {
        it(`gives ${email} the ${roleName} fixture`, () => {
            const me = stubMe(email);
            expect(me.portal).toBe(portal);
            expect(me.fullName).toBe(`Stub ${roleName}`);
            expect(me.id).toBe(
                `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
            );
            expect(me.assignedRole).toEqual({
                id: roleId,
                name: roleName,
                status: "ACTIVE",
                isSystem:
                    roleName === "Platform Owner" ||
                    roleName === "Tenant Admin",
            });
            expect(me.sessionId).toBe(`SES-STUB${String(n).padStart(4, "0")}`);
        });
    }

    it("trims and lowercases the email to pick the row", () => {
        const me = stubMe("  KYC@CareConnect.TEST ");
        expect(me.email).toBe("kyc@careconnect.test");
        expect(me.assignedRole.name).toBe("KYC Officer");
    });

    it("shapes the platform fixture like the live Platform Owner", () => {
        const me = stubMe("platform@careconnect.test");
        expect(me.role).toBe("ROLE_SUPER_ADMIN");
        expect(me.tenantSlug).toBeNull();
        expect(me.organisationName).toBe("CareConnect");
        expect(me.permissions).toHaveLength(6);
        expect(me.canManageAccess).toBe(true);
        expect(me.permissions[0]).toEqual({
            module: "TENANT_MANAGEMENT",
            label: "Tenant Management",
            read: true,
            write: true,
            configure: true,
        });
    });

    it("shapes tenant fixtures with the Bright Care tenant", () => {
        const me = stubMe("support@careconnect.test");
        expect(me.role).toBe("ROLE_TENANT_ADMIN");
        expect(me.tenantSlug).toBe("brightcare");
        expect(me.organisationName).toBe("Bright Care");
    });

    it("gives the Clinical Manager its store matrix, in the module order", () => {
        expect(stubAdminUser("clinical@careconnect.test").permissions).toEqual([
            "CARE_STAFF.read",
            "VISITS_OPERATIONS.read",
            "VISITS_OPERATIONS.write",
            "CLINICAL_MANAGEMENT.read",
            "CLINICAL_MANAGEMENT.write",
            "CLINICAL_MANAGEMENT.configure",
            "REPORTS_ANALYTICS.read",
        ]);
    });

    it("follows a change to the stub's own role in the mock store", () => {
        const role = getMockStore().roles.PLATFORM.find(
            r => r.name === "Access Admin",
        )!;
        role.permissions = role.permissions.map(p =>
            p.module === "ACCESS_MANAGEMENT" ? { ...p, configure: false } : p,
        );

        const admin = stubAdminUser("access@careconnect.test");

        expect(admin.permissions).toContain("ACCESS_MANAGEMENT.read");
        expect(admin.permissions).not.toContain("ACCESS_MANAGEMENT.configure");
        expect(admin.canManageAccess).toBe(false);
    });

    it("grants nothing while the stub's own role is inactive", () => {
        const role = getMockStore().roles.PLATFORM.find(
            r => r.name === "Access Admin",
        )!;
        role.status = "INACTIVE";

        const me = stubMe("access@careconnect.test");

        expect(me.assignedRole.status).toBe("INACTIVE");
        expect(me.permissions).toEqual([]);
        expect(me.canManageAccess).toBe(false);
    });

    it("gives the Finance Manager configure on Finance", () => {
        expect(stubAdminUser("finance@careconnect.test").permissions).toEqual([
            "FINANCE.read",
            "FINANCE.write",
            "FINANCE.configure",
            "REPORTS_ANALYTICS.read",
            "CARE_STAFF.read",
        ]);
    });

    it("gives the Read Only Viewer read only, without access or config", () => {
        const permissions = stubAdminUser(
            "readonly@careconnect.test",
        ).permissions;
        expect(permissions).toHaveLength(11);
        expect(permissions.every(p => p.endsWith(".read"))).toBe(true);
        expect(permissions).not.toContain("ACCESS_MANAGEMENT.read");
        expect(permissions).not.toContain("SYSTEM_CONFIGURATION.read");
    });

    it("gives the Access Viewer read on Access Management only", () => {
        const admin = stubAdminUser("viewer@careconnect.test");
        expect(admin.permissions).toEqual(["ACCESS_MANAGEMENT.read"]);
        expect(admin.canManageAccess).toBe(false);
    });

    it("gives the Tenant Admin its 11 tenant modules plus the 6 derived grants", () => {
        const admin = stubAdminUser("anyone@example.com");
        expect(admin.permissions).toHaveLength(39);
        expect(
            admin.permissions.filter(
                permission =>
                    permission.startsWith("ACCESS_MANAGEMENT.") ||
                    permission.startsWith("SYSTEM_CONFIGURATION."),
            ),
        ).toEqual([
            "ACCESS_MANAGEMENT.read",
            "ACCESS_MANAGEMENT.write",
            "ACCESS_MANAGEMENT.configure",
            "SYSTEM_CONFIGURATION.read",
            "SYSTEM_CONFIGURATION.write",
            "SYSTEM_CONFIGURATION.configure",
        ]);
        // Passed through from `/auth/me` unchanged (spec 0009 security model).
        expect(admin.canManageAccess).toBe(false);
    });

    it("gives the Access Auditor write without configure", () => {
        const admin = stubAdminUser("auditor@careconnect.test");
        expect(admin.permissions).toEqual([
            "ACCESS_MANAGEMENT.read",
            "ACCESS_MANAGEMENT.write",
            "SYSTEM_CONFIGURATION.read",
        ]);
        expect(admin.canManageAccess).toBe(false);
    });

    it("passes canManageAccess through from /auth/me unchanged", () => {
        for (const [email] of rows) {
            const admin = stubAdminUser(email);
            expect(admin.canManageAccess, email).toBe(
                stubMe(email).canManageAccess,
            );
        }
    });

    it("does not match inherited object keys as an email", () => {
        expect(stubMe("constructor").assignedRole.name).toBe("Tenant Admin");
    });
});
