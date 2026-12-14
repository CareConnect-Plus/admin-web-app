import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ModuleAccess } from "@/features/auth/types";

import { flattenModuleAccess, resetUnknownModuleWarnings } from "./flatten";

// covers: spec 0005 AC-9 (flatten the module matrix, fail closed on unknown
// modules); spec 0009 AC-5 (write or configure also grants read)

function access(
    module: string,
    read: boolean,
    write = false,
    configure = false,
): ModuleAccess {
    // A key the wire enum may not list yet: the flattener must still cope.
    return {
        module: module as ModuleAccess["module"],
        label: module,
        read,
        write,
        configure,
    };
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    resetUnknownModuleWarnings();
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
    warn.mockRestore();
    vi.unstubAllEnvs();
});

describe("flattenModuleAccess", () => {
    it("returns one permission per true flag, in API order", () => {
        expect(
            flattenModuleAccess([
                access("FINANCE", true, true, true),
                access("CARE_STAFF", true, false, false),
            ]),
        ).toEqual([
            "FINANCE.read",
            "FINANCE.write",
            "FINANCE.configure",
            "CARE_STAFF.read",
        ]);
    });

    it("grants read with configure, but never write", () => {
        expect(
            flattenModuleAccess([access("FINANCE", false, false, true)]),
        ).toEqual(["FINANCE.read", "FINANCE.configure"]);
    });

    it("grants read with write, but never configure", () => {
        expect(
            flattenModuleAccess([access("FINANCE", false, true, false)]),
        ).toEqual(["FINANCE.read", "FINANCE.write"]);
    });

    it("keeps write and configure independent of each other", () => {
        expect(
            flattenModuleAccess([access("FINANCE", false, true, true)]),
        ).toEqual(["FINANCE.read", "FINANCE.write", "FINANCE.configure"]);
    });

    it("grants nothing for a module with every flag false", () => {
        expect(flattenModuleAccess([access("FINANCE", false)])).toEqual([]);
    });

    it("returns an empty list for an empty matrix", () => {
        expect(flattenModuleAccess([])).toEqual([]);
    });

    it("drops duplicates when a module appears twice", () => {
        expect(
            flattenModuleAccess([
                access("ACCESS_MANAGEMENT", true),
                access("ACCESS_MANAGEMENT", true, true),
            ]),
        ).toEqual(["ACCESS_MANAGEMENT.read", "ACCESS_MANAGEMENT.write"]);
    });

    it("grants nothing for an unknown module and warns once per key", () => {
        const result = flattenModuleAccess([
            access("BILLING_V2", true, true, true),
            access("CARE_STAFF", true),
        ]);
        flattenModuleAccess([access("BILLING_V2", true)]);
        expect(result).toEqual(["CARE_STAFF.read"]);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn).toHaveBeenCalledWith(
            "[permissions] Unknown module BILLING_V2 from the API. Ignored.",
        );
    });

    it("warns again after resetUnknownModuleWarnings", () => {
        flattenModuleAccess([access("BILLING_V2", true)]);
        resetUnknownModuleWarnings();
        flattenModuleAccess([access("BILLING_V2", true)]);
        expect(warn).toHaveBeenCalledTimes(2);
    });

    it("does not warn in production, and still grants nothing", () => {
        vi.stubEnv("NODE_ENV", "production");
        expect(flattenModuleAccess([access("BILLING_V2", true)])).toEqual([]);
        expect(warn).not.toHaveBeenCalled();
    });

    it("matches module keys exactly, so case matters", () => {
        expect(flattenModuleAccess([access("finance", true)])).toEqual([]);
    });
});
