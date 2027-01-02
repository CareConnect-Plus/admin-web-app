import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type {
    EscalatedTicket,
    EscalatedTicketDetail,
    EscalationSummary,
    TicketActivity,
} from "./types";

// covers: spec 0005 AC-6 (wire keys) for escalated tickets

describe("escalated ticket domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof EscalatedTicket>().toEqualTypeOf<
            keyof Schema<"PlatformSupportTicketRow">
        >();
        expectTypeOf<keyof EscalatedTicketDetail>().toEqualTypeOf<
            keyof Schema<"PlatformSupportTicketDetail">
        >();
        expectTypeOf<keyof EscalationSummary>().toEqualTypeOf<
            keyof Schema<"PlatformSupportCards">
        >();
        expectTypeOf<keyof TicketActivity>().toEqualTypeOf<
            keyof Schema<"Activity">
        >();
        expect(true).toBe(true);
    });
});
