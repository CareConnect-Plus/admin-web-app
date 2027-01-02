import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type {
    ConsentRecord,
    ConsentRow,
    ConsentSummary,
    ReportInput,
    ReportRun,
} from "./types";

// covers: spec 0005 AC-6 (wire keys) for compliance

describe("compliance domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof ConsentRow>().toEqualTypeOf<
            keyof Schema<"ConsentRow">
        >();
        expectTypeOf<keyof ConsentRecord>().toEqualTypeOf<
            keyof Schema<"ConsentRecord">
        >();
        expectTypeOf<keyof ConsentSummary>().toEqualTypeOf<
            keyof Schema<"ConsentSummary">
        >();
        expectTypeOf<keyof ReportRun>().toEqualTypeOf<
            keyof Schema<"ReportRun">
        >();
        expectTypeOf<keyof ReportInput>().toEqualTypeOf<
            keyof Schema<"ReportInput">
        >();
        expect(true).toBe(true);
    });
});
