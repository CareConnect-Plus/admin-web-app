import { describe, expect, it } from "vitest";

import type { AdminRole } from "@/features/auth/types";

import { DEFAULT_ROLE_PERMISSIONS, ROLE_LABELS } from "./catalog";
import { PERMISSIONS } from "./types";

// covers: AC-1 (the 42 name catalog), AC-3 (default role permissions), AC-16 (Read Only Viewer holds only view names)

const ROLES = Object.keys(DEFAULT_ROLE_PERMISSIONS) as AdminRole[];

describe("PERMISSIONS", () => {
    it("holds exactly 42 unique names", () => {
        expect(PERMISSIONS).toHaveLength(42);
        expect(new Set(PERMISSIONS).size).toBe(42);
    });

    it("names every permission as <area>.<action>", () => {
        for (const permission of PERMISSIONS) {
            expect(permission).toMatch(/^[a-z]+\.[a-z]+$/);
        }
    });

    it("gives every area a view permission", () => {
        const areas = new Set(PERMISSIONS.map(p => p.split(".")[0]));
        for (const area of areas) {
            expect(PERMISSIONS).toContain(`${area}.view`);
        }
    });
});

describe("DEFAULT_ROLE_PERMISSIONS", () => {
    it("covers all seven roles", () => {
        expect(ROLES.sort()).toEqual(
            [
                "CLINICAL_MANAGER",
                "FINANCE_MANAGER",
                "KYC_OFFICER",
                "READ_ONLY_VIEWER",
                "SUPERVISOR_MANAGER",
                "SUPER_ADMIN",
                "SUPPORT_AGENT",
            ].sort(),
        );
    });

    it("gives Super Admin every permission", () => {
        expect([...DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN].sort()).toEqual(
            [...PERMISSIONS].sort(),
        );
    });

    it("only uses names from the catalog, without duplicates", () => {
        for (const role of ROLES) {
            const perms = DEFAULT_ROLE_PERMISSIONS[role];
            expect(new Set(perms).size, role).toBe(perms.length);
            for (const permission of perms) {
                expect(PERMISSIONS, role).toContain(permission);
            }
        }
    });

    it("gives Read Only Viewer only view permissions", () => {
        for (const permission of DEFAULT_ROLE_PERMISSIONS.READ_ONLY_VIEWER) {
            expect(permission.endsWith(".view")).toBe(true);
        }
    });

    it("gives Read Only Viewer every view except roles, admins, config and the Platform areas", () => {
        const excluded = [
            "roles.view",
            "admins.view",
            "config.view",
            // spec 0004 AC-3: Read Only Viewer never holds Platform views.
            "tenants.view",
            "billing.view",
            "monitoring.view",
            "escalations.view",
        ];
        const expected = PERMISSIONS.filter(
            p => p.endsWith(".view") && !excluded.includes(p),
        );
        expect([...DEFAULT_ROLE_PERMISSIONS.READ_ONLY_VIEWER].sort()).toEqual(
            [...expected].sort(),
        );
        expect(DEFAULT_ROLE_PERMISSIONS.READ_ONLY_VIEWER).toContain(
            "audit.view",
        );
    });

    it("matches the spec table for the narrower roles", () => {
        expect(DEFAULT_ROLE_PERMISSIONS.KYC_OFFICER).toEqual([
            "kyc.view",
            "kyc.decide",
            "users.view",
        ]);
        expect(DEFAULT_ROLE_PERMISSIONS.SUPPORT_AGENT).toEqual([
            "tickets.view",
            "tickets.manage",
            "users.view",
        ]);
        expect([...DEFAULT_ROLE_PERMISSIONS.SUPERVISOR_MANAGER].sort()).toEqual(
            [
                "supervisors.manage",
                "supervisors.view",
                "users.view",
                "visits.view",
            ],
        );
    });

    it("matches the spec table for Clinical and Finance managers", () => {
        expect([...DEFAULT_ROLE_PERMISSIONS.CLINICAL_MANAGER].sort()).toEqual([
            "analytics.view",
            "devices.manage",
            "devices.view",
            "emar.view",
            "incidents.manage",
            "incidents.view",
            "intake.decide",
            "intake.view",
            "matching.manage",
            "matching.view",
            "reports.view",
            "users.view",
            "visits.view",
        ]);
        expect([...DEFAULT_ROLE_PERMISSIONS.FINANCE_MANAGER].sort()).toEqual([
            "analytics.view",
            "finance.view",
            "fx.manage",
            "fx.view",
            "gateways.manage",
            "gateways.view",
            "payroll.disburse",
            "payroll.view",
            "plans.view",
            "reports.generate",
            "reports.view",
            "users.view",
        ]);
    });

    it("hands each caller its own copy for Super Admin, not the catalog itself", () => {
        expect(DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN).not.toBe(PERMISSIONS);
    });
});

describe("ROLE_LABELS", () => {
    it("labels every role in plain words", () => {
        expect(ROLE_LABELS).toEqual({
            SUPER_ADMIN: "Super Admin",
            CLINICAL_MANAGER: "Clinical Manager",
            FINANCE_MANAGER: "Finance Manager",
            KYC_OFFICER: "KYC Officer",
            SUPERVISOR_MANAGER: "Supervisor Manager",
            SUPPORT_AGENT: "Support Agent",
            READ_ONLY_VIEWER: "Read Only Viewer",
        });
    });
});
