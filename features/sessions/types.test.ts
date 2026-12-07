import { describe, expect, expectTypeOf, it } from "vitest";

import type { Page, Schema } from "@/lib/api/types";

import {
    SESSION_ENDED_REASONS,
    SESSION_STATUSES,
    type SessionDetail,
    type SessionEndedReason,
    type SessionRow,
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
            keyof Schema<"Summary">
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
