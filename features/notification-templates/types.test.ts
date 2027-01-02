import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type {
    NotificationTemplate,
    TemplateInput,
    TemplatePreview,
} from "./types";

// covers: spec 0005 AC-6 (wire keys) for spec 0026

describe("domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof NotificationTemplate>().toEqualTypeOf<
            keyof Schema<"Template">
        >();
        expectTypeOf<keyof TemplateInput>().toEqualTypeOf<
            keyof Schema<"TemplateInput">
        >();
        expectTypeOf<keyof TemplatePreview>().toEqualTypeOf<
            keyof Schema<"TemplatePreview">
        >();
        expect(true).toBe(true);
    });
});
