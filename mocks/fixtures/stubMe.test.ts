import { describe, expect, expectTypeOf, it, vi } from "vitest";

import type { Me } from "@/features/auth/types";
import { resetUnknownModuleWarnings } from "@/features/permissions/flatten";
import type { Schema } from "@/lib/api/types";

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
            portal: "TENANT",
            tenantSlug: "brightcare",
            organisationName: "Bright Care",
            sessionId: "SES-STUB0001",
            role: me.assignedRole,
            permissions: ["CARE_STAFF.read", "CARE_STAFF.write"],
            canManageAccess: false,
        });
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
                    module: "BILLING_V2",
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
    const rows: [string, string, string, number][] = [
        ["platform@careconnect.test", "PLATFORM", "Platform Owner", 1],
        ["clinical@careconnect.test", "TENANT", "Clinical Manager", 2],
        ["finance@careconnect.test", "TENANT", "Finance Manager", 3],
        ["kyc@careconnect.test", "TENANT", "KYC Officer", 4],
        ["supervisors@careconnect.test", "TENANT", "Supervisor Manager", 5],
        ["support@careconnect.test", "TENANT", "Support Agent", 6],
        ["readonly@careconnect.test", "TENANT", "Read Only Viewer", 7],
        ["someone@careconnect.test", "TENANT", "Tenant Admin", 8],
    ];

    for (const [email, portal, roleName, n] of rows) {
        it(`gives ${email} the ${roleName} fixture`, () => {
            const me = stubMe(email);
            expect(me.portal).toBe(portal);
            expect(me.fullName).toBe(`Stub ${roleName}`);
            expect(me.id).toBe(`00000000-0000-4000-8000-00000000000${n}`);
            expect(me.assignedRole).toEqual({
                id: `10000000-0000-4000-8000-00000000000${n}`,
                name: roleName,
                status: "ACTIVE",
                isSystem:
                    roleName === "Platform Owner" ||
                    roleName === "Tenant Admin",
            });
            expect(me.sessionId).toBe("SES-STUB0001");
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

    it("gives the Clinical Manager its listed modules and levels", () => {
        expect(stubAdminUser("clinical@careconnect.test").permissions).toEqual([
            "CLINICAL_MANAGEMENT.read",
            "CLINICAL_MANAGEMENT.write",
            "VISIT_OPERATIONS.read",
            "VISIT_OPERATIONS.write",
            "CARE_STAFF.read",
            "REPORTS_ANALYTICS.read",
        ]);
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
        expect(permissions).toHaveLength(8);
        expect(permissions.every(p => p.endsWith(".read"))).toBe(true);
        expect(permissions).not.toContain("ACCESS_MANAGEMENT.read");
        expect(permissions).not.toContain("SYSTEM_CONFIGURATION.read");
    });

    it("gives the Tenant Admin every tenant module at every level", () => {
        const admin = stubAdminUser("anyone@example.com");
        expect(admin.permissions).toHaveLength(30);
        expect(admin.canManageAccess).toBe(true);
    });

    it("grants canManageAccess only with ACCESS_MANAGEMENT.configure", () => {
        for (const [email] of rows) {
            const admin = stubAdminUser(email);
            expect(admin.canManageAccess, email).toBe(
                admin.permissions.includes("ACCESS_MANAGEMENT.configure"),
            );
        }
    });

    it("does not match inherited object keys as an email", () => {
        expect(stubMe("constructor").assignedRole.name).toBe("Tenant Admin");
    });
});
