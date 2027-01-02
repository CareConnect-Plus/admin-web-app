import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type {
    EscalationLevel,
    SupportSummary,
    SupportTicket,
    SupportTicketDetail,
    TicketActivity,
} from "./types";

// covers: spec 0005 AC-6 (wire keys) for support tickets

describe("support ticket domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof SupportTicket>().toEqualTypeOf<
            keyof Schema<"SupportTicketRow">
        >();
        expectTypeOf<keyof SupportTicketDetail>().toEqualTypeOf<
            keyof Schema<"SupportTicketDetail">
        >();
        expectTypeOf<keyof SupportSummary>().toEqualTypeOf<
            keyof Schema<"SupportSummary">
        >();
        expectTypeOf<keyof TicketActivity>().toEqualTypeOf<
            keyof Schema<"Activity">
        >();
        expectTypeOf<EscalationLevel>().toEqualTypeOf<
            NonNullable<SupportTicket["level"]>
        >();
        expect(true).toBe(true);
    });
});
