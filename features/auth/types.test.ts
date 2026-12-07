import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import {
    AUTH_STATUSES,
    type AssignedRole,
    type AuthResult,
    type Challenge,
    type InviteView,
    type Me,
    type MessageResponse,
    type ModuleAccess,
    type ResetView,
    type Tokens,
    type UserView,
} from "./types";

// covers: spec 0005 AC-4 (status union), AC-6 (every response type has the wire's keys)

describe("auth domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof Challenge>().toEqualTypeOf<
            keyof Schema<"Challenge">
        >();
        expectTypeOf<keyof AuthResult>().toEqualTypeOf<
            keyof Schema<"AuthResult">
        >();
        expectTypeOf<keyof Tokens>().toEqualTypeOf<keyof Schema<"Tokens">>();
        expectTypeOf<keyof UserView>().toEqualTypeOf<
            keyof Schema<"UserView">
        >();
        expectTypeOf<keyof Me>().toEqualTypeOf<keyof Schema<"MeResponse">>();
        expectTypeOf<keyof AssignedRole>().toEqualTypeOf<
            keyof Schema<"AssignedRole">
        >();
        expectTypeOf<keyof ModuleAccess>().toEqualTypeOf<
            keyof Schema<"ModuleAccess">
        >();
        expectTypeOf<keyof ResetView>().toEqualTypeOf<
            keyof Schema<"ResetView">
        >();
        expectTypeOf<keyof InviteView>().toEqualTypeOf<
            keyof Schema<"InviteView">
        >();
        expectTypeOf<keyof MessageResponse>().toEqualTypeOf<
            keyof Schema<"MessageResponse">
        >();
        expect(true).toBe(true);
    });

    it("make conditional fields nullable and dev fields optional", () => {
        expectTypeOf<Me["tenantSlug"]>().toEqualTypeOf<string | null>();
        expectTypeOf<Me["fullName"]>().toEqualTypeOf<string>();
        expectTypeOf<AuthResult["session"]>().toEqualTypeOf<Tokens | null>();
        expectTypeOf<Challenge>().toHaveProperty("devCode");
        expectTypeOf<Challenge["devCode"]>().toEqualTypeOf<
            string | null | undefined
        >();
        expect(true).toBe(true);
    });

    it("lists the auth statuses", () => {
        expect(AUTH_STATUSES).toEqual([
            "MFA_REQUIRED",
            "AUTHENTICATED",
            "ORGANISATION_REQUIRED",
        ]);
    });
});
