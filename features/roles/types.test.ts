import { describe, expect, expectTypeOf, it } from "vitest";

import type { Page, Schema } from "@/lib/api/types";

import {
    ROLE_STATUSES,
    type AdminsAssigned,
    type ModifiedBy,
    type ModulePermission,
    type PermissionModule,
    type Person,
    type RoleCard,
    type RoleDetail,
    type RoleStatus,
} from "./types";

// covers: spec 0005 AC-3 (Page<RoleCard>), AC-4 (status union), AC-6 (wire keys)

describe("roles domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof RoleCard>().toEqualTypeOf<
            keyof Schema<"RoleCard">
        >();
        expectTypeOf<keyof RoleDetail>().toEqualTypeOf<
            keyof Schema<"RoleDetail">
        >();
        expectTypeOf<keyof AdminsAssigned>().toEqualTypeOf<
            keyof Schema<"AdminsAssigned">
        >();
        expectTypeOf<keyof Person>().toEqualTypeOf<keyof Schema<"Person">>();
        expectTypeOf<keyof ModulePermission>().toEqualTypeOf<
            keyof Schema<"ModulePermission">
        >();
        expectTypeOf<keyof ModifiedBy>().toEqualTypeOf<
            keyof Schema<"ModifiedBy">
        >();
        expectTypeOf<keyof PermissionModule>().toEqualTypeOf<
            keyof Schema<"Module">
        >();
        expectTypeOf<keyof Page<RoleCard>>().toEqualTypeOf<
            keyof Schema<"PageRoleCard">
        >();
        expect(true).toBe(true);
    });

    it("type the status as the union, matching the wire's enum", () => {
        expectTypeOf<RoleCard["status"]>().toEqualTypeOf<RoleStatus>();
        expectTypeOf<
            NonNullable<Schema<"RoleInput">["status"]>
        >().toEqualTypeOf<RoleStatus>();
        expect(ROLE_STATUSES).toEqual(["ACTIVE", "INACTIVE"]);
    });
});
