import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type { MyLogin, MyProfile } from "./types";

// covers: spec 0005 AC-6 (every response type has the wire's keys)

describe("profile domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof MyProfile>().toEqualTypeOf<
            keyof Schema<"MyProfile">
        >();
        expectTypeOf<keyof MyLogin>().toEqualTypeOf<keyof Schema<"MyLogin">>();
        expect(true).toBe(true);
    });
});
