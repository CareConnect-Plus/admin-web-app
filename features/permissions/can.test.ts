import { describe, expect, it } from "vitest";

import { can } from "./can";

// covers: AC-5 (can() with one permission or anyOf; empty anyOf is false)

describe("can", () => {
    it("allows a single permission the admin holds", () => {
        expect(can(["kyc.view", "kyc.decide"], "kyc.decide")).toBe(true);
    });

    it("refuses a single permission the admin does not hold", () => {
        expect(can(["kyc.view"], "kyc.decide")).toBe(false);
    });

    it("refuses everything for an empty permission list", () => {
        expect(can([], "kyc.view")).toBe(false);
        expect(can([], { anyOf: ["kyc.view", "users.view"] })).toBe(false);
    });

    it("allows anyOf when at least one permission is held", () => {
        expect(can(["users.view"], { anyOf: ["kyc.view", "users.view"] })).toBe(
            true,
        );
    });

    it("refuses anyOf when none of the permissions are held", () => {
        expect(
            can(["tickets.view"], { anyOf: ["kyc.view", "users.view"] }),
        ).toBe(false);
    });

    it("refuses an empty anyOf, even for an admin holding everything", () => {
        expect(can(["kyc.view", "users.view"], { anyOf: [] })).toBe(false);
    });

    it("does not treat a view permission as its write action", () => {
        expect(can(["payroll.view"], "payroll.disburse")).toBe(false);
    });

    it("does not change the list it is given", () => {
        const permissions = Object.freeze(["kyc.view"] as const);
        expect(() => can(permissions, "kyc.view")).not.toThrow();
        expect(permissions).toEqual(["kyc.view"]);
    });
});
