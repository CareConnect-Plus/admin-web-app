import { describe, expect, it } from "vitest";

import { can } from "./can";

// covers: AC-5 (can() with one permission or anyOf; empty anyOf is false), spec 0029 AC-4 (allOf)

describe("can", () => {
    it("allows a single permission the admin holds", () => {
        expect(
            can(["CARE_STAFF.read", "CARE_STAFF.write"], "CARE_STAFF.write"),
        ).toBe(true);
    });

    it("refuses a single permission the admin does not hold", () => {
        expect(can(["CARE_STAFF.read"], "CARE_STAFF.write")).toBe(false);
    });

    it("refuses everything for an empty permission list", () => {
        expect(can([], "CARE_STAFF.read")).toBe(false);
        expect(
            can([], { anyOf: ["CARE_STAFF.read", "VISITS_OPERATIONS.read"] }),
        ).toBe(false);
    });

    it("allows anyOf when at least one permission is held", () => {
        expect(
            can(["VISITS_OPERATIONS.read"], {
                anyOf: ["CARE_STAFF.read", "VISITS_OPERATIONS.read"],
            }),
        ).toBe(true);
    });

    it("refuses anyOf when none of the permissions are held", () => {
        expect(
            can(["COMMUNICATION.read"], {
                anyOf: ["CARE_STAFF.read", "VISITS_OPERATIONS.read"],
            }),
        ).toBe(false);
    });

    it("refuses an empty anyOf, even for an admin holding everything", () => {
        expect(
            can(["CARE_STAFF.read", "VISITS_OPERATIONS.read"], { anyOf: [] }),
        ).toBe(false);
    });

    it("allows allOf only when every permission is held", () => {
        const check = {
            allOf: ["CARE_STAFF.read", "VISITS_OPERATIONS.read"],
        } as const;
        expect(can(["CARE_STAFF.read", "VISITS_OPERATIONS.read"], check)).toBe(
            true,
        );
        expect(can(["CARE_STAFF.read"], check)).toBe(false);
    });

    it("refuses an empty allOf, even for an admin holding everything", () => {
        expect(can(["CARE_STAFF.read"], { allOf: [] })).toBe(false);
    });

    it("does not treat a view permission as its write action", () => {
        expect(can(["FINANCE.read"], "FINANCE.write")).toBe(false);
    });

    it("does not change the list it is given", () => {
        const permissions = Object.freeze(["CARE_STAFF.read"] as const);
        expect(() => can(permissions, "CARE_STAFF.read")).not.toThrow();
        expect(permissions).toEqual(["CARE_STAFF.read"]);
    });
});
