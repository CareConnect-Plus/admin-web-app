import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type {
    ComingDetails,
    Organization,
    SystemParameterName,
    SystemParameters,
    SystemParametersInput,
    SystemParametersView,
} from "./types";

// covers: spec 0005 AC-6 (every response type has the wire's keys)

describe("settings domain types", () => {
    it("keep every wire key, beside the ones still to come", () => {
        expectTypeOf<keyof Organization>().toEqualTypeOf<
            keyof Schema<"Allowed"> | keyof ComingDetails
        >();
        expect(true).toBe(true);
    });

    it("keep every wire key of the system parameters", () => {
        type Wire = keyof Schema<"Parameters">;
        expectTypeOf<keyof SystemParameters>().toEqualTypeOf<Wire>();
        expectTypeOf<keyof SystemParametersInput>().toEqualTypeOf<Wire>();
        expectTypeOf<SystemParameterName>().toEqualTypeOf<Wire>();
        expectTypeOf<keyof SystemParametersView>().toEqualTypeOf<
            keyof Schema<"ParametersView">
        >();
        expect(true).toBe(true);
    });

    // Fails once the contract has them: take them from it instead (slice 2).
    it("assume only keys the contract does not have", () => {
        expectTypeOf<
            Extract<keyof Schema<"Allowed">, keyof ComingDetails>
        >().toBeNever();
        expect(true).toBe(true);
    });
});
