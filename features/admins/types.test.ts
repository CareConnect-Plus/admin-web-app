import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import {
    ACCOUNT_STATUSES,
    INVITE_STATUSES,
    type AdminCards,
    type AdminInvitation,
    type AdminRow,
    type AssignedUser,
    type InviteCreated,
    type InvitedBy,
    type PendingInvite,
    type PlatformAdmin,
    type PlatformAdminDetail,
    type ScheduledStatus,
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
        expectTypeOf<keyof PlatformAdminDetail>().toEqualTypeOf<
            keyof Schema<"PlatformAdminDetail">
        >();
        expectTypeOf<keyof AdminCards>().toEqualTypeOf<
            keyof Schema<"AdminCards">
        >();
        expectTypeOf<keyof InvitedBy>().toEqualTypeOf<
            keyof Schema<"InvitedBy">
        >();
        expectTypeOf<keyof AdminInvitation>().toEqualTypeOf<
            keyof Schema<"AdminInvitation">
        >();
        expectTypeOf<keyof ScheduledStatus>().toEqualTypeOf<
            keyof Schema<"ScheduledStatus">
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
