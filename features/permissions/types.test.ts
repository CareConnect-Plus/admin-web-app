import { describe, expect, expectTypeOf, it } from "vitest";

import {
    ACCESS_LEVELS,
    MODULE_KEYS,
    MODULE_LABELS,
    PLATFORM_MODULES,
    TENANT_MODULES,
    isModuleKey,
    type ModuleKey,
} from "./modules";
import type { Schema } from "@/lib/api/types";

import { PERMISSIONS, type Permission } from "./types";

// covers: spec 0005 AC-8 (module catalog, access levels, derived permissions)

describe("module catalog", () => {
    it("has the 6 platform and 11 tenant modules", () => {
        expect(PLATFORM_MODULES).toHaveLength(6);
        expect(TENANT_MODULES).toHaveLength(11);
    });

    it("lists the 11 wire tenant modules with no settings modules (AC-6)", () => {
        expect([...TENANT_MODULES]).toEqual([
            "DASHBOARD",
            "CARE_STAFF",
            "PATIENT_CARE",
            "VISITS_OPERATIONS",
            "CLINICAL_MANAGEMENT",
            "FINANCE",
            "TRAINING_LMS",
            "COMPLIANCE",
            "COMMUNICATION",
            "REPORTS_ANALYTICS",
            "SUPPORT",
        ]);
    });

    it("counts the two shared keys once, 17 modules in all", () => {
        expect(MODULE_KEYS).toHaveLength(17);
        expect(new Set(MODULE_KEYS).size).toBe(17);
    });

    it("labels every module", () => {
        expect(Object.keys(MODULE_LABELS).sort()).toEqual(
            [...MODULE_KEYS].sort(),
        );
        expect(MODULE_LABELS.CARE_STAFF).toBe("Care & Staff");
    });

    it("matches the wire's module enum exactly", () => {
        expectTypeOf<ModuleKey>().toEqualTypeOf<
            NonNullable<Schema<"ModulePermission">["module"]>
        >();
        expect(true).toBe(true);
    });

    it("knows its own keys and nothing else", () => {
        expect(isModuleKey("CARE_STAFF")).toBe(true);
        expect(isModuleKey("BILLING_V2")).toBe(false);
        expect(isModuleKey("toString")).toBe(false);
    });

    it("has the three access levels", () => {
        expect(ACCESS_LEVELS).toEqual(["read", "write", "configure"]);
    });
});

describe("PERMISSIONS", () => {
    it("is every module crossed with every level, 51 names", () => {
        expect(PERMISSIONS).toHaveLength(51);
        expect(new Set(PERMISSIONS).size).toBe(51);
        expect(PERMISSIONS).toContain("TENANT_MANAGEMENT.read");
        expect(PERMISSIONS).toContain("SYSTEM_CONFIGURATION.configure");
    });

    it("types a permission as <MODULE>.<level>", () => {
        expectTypeOf<"CARE_STAFF.write">().toMatchTypeOf<Permission>();
        // @ts-expect-error `kyc.view` is an old spec 0003 name.
        const old: Permission = "kyc.view";
        expect(old).toBe("kyc.view");
    });
});
