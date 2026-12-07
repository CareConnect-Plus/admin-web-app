import { describe, expect, expectTypeOf, it } from "vitest";

import {
    KNOWN_ERROR_CODES,
    type ApiError,
    type Domain,
    type Input,
    type Page,
    type Portal,
    type Schema,
} from "@/lib/api/types";

/*
 * Type tests (spec 0005, AC-2 and AC-3). They are checked by `tsc --noEmit`;
 * at run time they do nothing, so each `it` also holds one trivial assertion.
 */

type Wire = {
    id?: string;
    note?: string | null;
    status?: string;
    nested?: { a?: string };
};

describe("Domain", () => {
    it("makes every key present and drops null", () => {
        type D = Domain<Wire>;
        expectTypeOf<D>().toEqualTypeOf<{
            id: string;
            note: string;
            status: string;
            nested: { a?: string };
        }>();
        expect(true).toBe(true);
    });

    it("keeps null only on the listed nullable keys", () => {
        type D = Domain<Wire, "note">;
        expectTypeOf<D["note"]>().toEqualTypeOf<string | null>();
        expectTypeOf<D["id"]>().toEqualTypeOf<string>();
        expect(true).toBe(true);
    });

    it("replaces overridden keys verbatim", () => {
        type D = Domain<Wire, never, { status: "ON" | "OFF" }>;
        expectTypeOf<D["status"]>().toEqualTypeOf<"ON" | "OFF">();
        expect(true).toBe(true);
    });

    it("keeps an override's own optionality", () => {
        type D = Domain<Wire, never, { note?: string | null }>;
        expectTypeOf<D>().toEqualTypeOf<{
            id: string;
            status: string;
            nested: { a?: string };
            note?: string | null;
        }>();
        expect(true).toBe(true);
    });

    it("rejects an override key that is not on the wire type", () => {
        // @ts-expect-error `missing` is not a key of Wire.
        type D = Domain<Wire, never, { missing: string }>;
        expectTypeOf<D>().not.toBeNever();
        expect(true).toBe(true);
    });

    it("rejects a key that is both nullable and overridden", () => {
        // @ts-expect-error `note` cannot be nullable and overridden.
        type D = Domain<Wire, "note", { note: string }>;
        expectTypeOf<D>().not.toBeNever();
        expect(true).toBe(true);
    });

    it("rejects a nullable key that is not on the wire type", () => {
        // @ts-expect-error `missing` is not a key of Wire.
        type D = Domain<Wire, "missing">;
        expectTypeOf<D>().not.toBeNever();
        expect(true).toBe(true);
    });
});

describe("Input", () => {
    type WireBody = { email: string; password: string; portal?: string };

    it("keeps the wire's required and optional split", () => {
        expectTypeOf<Input<WireBody>>().toEqualTypeOf<WireBody>();
        expect(true).toBe(true);
    });

    it("replaces overridden keys verbatim", () => {
        type I = Input<WireBody, { portal?: Portal }>;
        expectTypeOf<I>().toEqualTypeOf<{
            email: string;
            password: string;
            portal?: Portal;
        }>();
        expect(true).toBe(true);
    });

    it("rejects an override key that is not on the wire type", () => {
        // @ts-expect-error `missing` is not a key of WireBody.
        type I = Input<WireBody, { missing: string }>;
        expectTypeOf<I>().not.toBeNever();
        expect(true).toBe(true);
    });
});

describe("shared primitives", () => {
    it("Portal is the wire's two values", () => {
        expectTypeOf<Portal>().toEqualTypeOf<"PLATFORM" | "TENANT">();
        expect(true).toBe(true);
    });

    it("Page<T> has the same keys as the wire's concrete pages", () => {
        expectTypeOf<keyof Page<unknown>>().toEqualTypeOf<
            keyof Schema<"PageRoleCard">
        >();
        expectTypeOf<keyof Page<unknown>>().toEqualTypeOf<
            keyof Schema<"PageSessionRow">
        >();
        expect(true).toBe(true);
    });

    it("ApiError has every wire key, with optional details", () => {
        expectTypeOf<keyof ApiError>().toEqualTypeOf<
            keyof Schema<"ApiError">
        >();
        expectTypeOf<ApiError>().toEqualTypeOf<{
            error: string;
            message: string;
            details?: Record<string, unknown>;
        }>();
        expect(true).toBe(true);
    });

    it("lists the known error codes", () => {
        expect(KNOWN_ERROR_CODES).toEqual([
            "UNAUTHORIZED",
            "PERMISSION_DENIED",
            "INVALID_CODE",
            "CODE_EXPIRED",
            "CHALLENGE_INVALID",
            "INVALID_CREDENTIALS",
            "TOO_MANY_ATTEMPTS",
            "ACCOUNT_DISABLED",
            "ACCOUNT_UNAVAILABLE",
            "ORGANISATION_SUSPENDED",
            "ORGANISATION_REQUIRED",
            "RESEND_TOO_SOON",
            "RESEND_LIMIT",
        ]);
    });
});
