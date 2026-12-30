import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import {
    ACCOUNT_STATUSES,
    INVITE_STATUSES,
    type AdminRow,
    type AssignedUser,
    type InviteCreated,
    type PendingInvite,
    type PlatformAdmin,
} from "./types";

// covers: spec 0005 AC-4 (status unions), AC-6 (wire keys)

describe("admins domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof AdminRow>().toEqualTypeOf<
            keyof Schema<"AdminRow">
        >();
        expectTypeOf<keyof AssignedUser>().toEqualTypeOf<
            keyof Schema<"AssignedUser">
        >();
        expectTypeOf<keyof PendingInvite>().toEqualTypeOf<
            keyof Schema<"PendingInvite">
        >();
        expectTypeOf<keyof InviteCreated>().toEqualTypeOf<
            keyof Schema<"InviteCreated">
        >();
        expectTypeOf<keyof PlatformAdmin>().toEqualTypeOf<
            keyof Schema<"PlatformAdminRow">
        >();
        expect(true).toBe(true);
    });

    it("make only the listed fields nullable", () => {
        expectTypeOf<AdminRow["lastLoginAt"]>().toEqualTypeOf<string | null>();
        expectTypeOf<AdminRow["email"]>().toEqualTypeOf<string>();
        expect(true).toBe(true);
    });

    it("list the assumed statuses", () => {
        expect(ACCOUNT_STATUSES).toEqual(["ACTIVE", "INVITED", "DISABLED"]);
        expect(INVITE_STATUSES).toEqual(["PENDING", "EXPIRED"]);
    });
});
