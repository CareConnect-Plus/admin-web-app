import { describe, expect, expectTypeOf, it } from "vitest";

import type { paths } from "@/lib/api/openapi";
import type { Page, Schema } from "@/lib/api/types";

import {
    SESSION_ENDED_REASONS,
    SESSION_LIST_STATUSES,
    SESSION_SCOPES,
    SESSION_STATUSES,
    type SessionDetail,
    type SessionEndedReason,
    type SessionListStatus,
    type SessionRow,
    type SessionScope,
    type SessionStatus,
    type SessionSummary,
    type SessionTerminated,
    type SessionTimeoutInput,
    type SessionUser,
} from "./types";

// covers: spec 0005 AC-3 (Page<SessionRow>), AC-4 (status unions), AC-6 (wire keys)

describe("sessions domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof SessionUser>().toEqualTypeOf<
            keyof Schema<"SessionUser">
        >();
        expectTypeOf<keyof SessionRow>().toEqualTypeOf<
            keyof Schema<"SessionRow">
        >();
        expectTypeOf<keyof SessionDetail>().toEqualTypeOf<
            keyof Schema<"SessionDetail">
        >();
        expectTypeOf<keyof SessionSummary>().toEqualTypeOf<
            keyof Schema<"SessionSummary">
        >();
        expectTypeOf<keyof SessionTerminated>().toEqualTypeOf<
            keyof Schema<"Terminated">
        >();
        expectTypeOf<keyof Page<SessionRow>>().toEqualTypeOf<
            keyof Schema<"PageSessionRow">
        >();
        expect(true).toBe(true);
    });

    it("match the wire's enums exactly", () => {
        expectTypeOf<
            NonNullable<Schema<"SessionRow">["status"]>
        >().toEqualTypeOf<SessionStatus>();
        expectTypeOf<
            NonNullable<Schema<"SessionDetail">["endedReason"]>
        >().toEqualTypeOf<SessionEndedReason>();
        expect(SESSION_STATUSES).toHaveLength(5);
        expect(SESSION_ENDED_REASONS).toHaveLength(5);
    });

    it("match the list query's enums exactly", () => {
        type ListQuery = NonNullable<
            paths["/api/v1/admin/sys/sessions"]["get"]["parameters"]["query"]
        >;
        expectTypeOf<
            NonNullable<ListQuery["status"]>
        >().toEqualTypeOf<SessionListStatus>();
        expectTypeOf<
            NonNullable<ListQuery["scope"]>
        >().toEqualTypeOf<SessionScope>();
        expect(SESSION_LIST_STATUSES).toHaveLength(7);
        expect(SESSION_SCOPES).toEqual(["PLATFORM", "ALL"]);
    });

    it("keep the nullable wire fields nullable", () => {
        expectTypeOf<SessionRow["ipAddress"]>().toEqualTypeOf<string | null>();
        expectTypeOf<SessionRow["organisationName"]>().toEqualTypeOf<string>();
        expectTypeOf<SessionUser["fullName"]>().toEqualTypeOf<string | null>();
        expectTypeOf<SessionDetail["expiresAt"]>().toEqualTypeOf<
            string | null
        >();
        expect(true).toBe(true);
    });

    it("let the timeout input send null to reset to the default", () => {
        expectTypeOf<SessionTimeoutInput>().toEqualTypeOf<{
            idleTimeoutMinutes: number | null;
        }>();
        expectTypeOf<
            SessionDetail["endedReason"]
        >().toEqualTypeOf<SessionEndedReason | null>();
        expect(true).toBe(true);
    });
});
