import { describe, expect, expectTypeOf, it } from "vitest";

import type { Page, Schema } from "@/lib/api/types";

import type {
    AuditChange,
    AuditEvent,
    AuditFilters,
    AuditRecord,
} from "./types";

// covers: spec 0005 AC-6 (wire keys) for the audit log

describe("audit log domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof AuditEvent>().toEqualTypeOf<
            keyof Schema<"AuditRow">
        >();
        expectTypeOf<keyof AuditChange>().toEqualTypeOf<
            keyof Schema<"Change">
        >();
        expectTypeOf<keyof AuditRecord>().toEqualTypeOf<
            keyof Schema<"AuditDetail">
        >();
        expectTypeOf<keyof AuditFilters>().toEqualTypeOf<
            keyof Schema<"Filters">
        >();
        expectTypeOf<keyof Page<AuditEvent>>().toEqualTypeOf<
            keyof Schema<"PageAuditRow">
        >();
        expect(true).toBe(true);
    });
});
