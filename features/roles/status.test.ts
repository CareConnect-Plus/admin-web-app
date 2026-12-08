import { describe, expect, it } from "vitest";

import { ROUTE_PERMISSIONS } from "@/features/permissions/routes";
import type { MatrixValues } from "@/features/roles/types";

import {
    deactivateWarning,
    losesRolesAccess,
    ROLES_CONFIGURE,
    ROLES_MODULE,
    ROLE_STATUS_BADGE,
} from "./status";

// covers: spec 0007 AC-3 (status badge words and tones), AC-13 (deactivate
// warning text), AC-17 (which change to your own role removes your access)

const matrix = (access?: MatrixValues[string]): MatrixValues =>
    (access ? { ACCESS_MANAGEMENT: access } : {}) as MatrixValues;

const flags = (read: boolean, write: boolean, configure: boolean) => ({
    read,
    write,
    configure,
});

describe("ROLE_STATUS_BADGE", () => {
    it("shows Active in the success tone and Inactive in neutral", () => {
        expect(ROLE_STATUS_BADGE.ACTIVE).toEqual({
            label: "Active",
            tone: "success",
        });
        expect(ROLE_STATUS_BADGE.INACTIVE).toEqual({
            label: "Inactive",
            tone: "neutral",
        });
    });
});

describe("deactivateWarning", () => {
    it("names the role and the plural holder count", () => {
        const warning = deactivateWarning("Operations Admin", 4);

        expect(warning.title).toBe("Deactivate role?");
        expect(warning.description).toMatch(
            /^4 admins hold Operations Admin\. /,
        );
        expect(warning.confirmLabel).toBe("Deactivate");
    });

    it("uses the singular for one holder", () => {
        expect(deactivateWarning("Access Admin", 1).description).toMatch(
            /^1 admin holds Access Admin\. /,
        );
    });
});

describe("losesRolesAccess", () => {
    it("is true when the role goes inactive, whatever the matrix", () => {
        expect(
            losesRolesAccess({
                active: false,
                matrix: matrix(flags(true, true, true)),
            }),
        ).toBe(true);
        expect(losesRolesAccess({ active: false })).toBe(true);
    });

    it("is false for a status only change that keeps the role active", () => {
        expect(losesRolesAccess({ active: true })).toBe(false);
    });

    it("is false while Access Management keeps Read and Configure", () => {
        expect(
            losesRolesAccess({
                active: true,
                matrix: matrix(flags(true, false, true)),
            }),
        ).toBe(false);
    });

    it("is true when Configure is unticked", () => {
        expect(
            losesRolesAccess({
                active: true,
                matrix: matrix(flags(true, true, false)),
            }),
        ).toBe(true);
    });

    it("is true when Read is unticked", () => {
        expect(
            losesRolesAccess({
                active: true,
                matrix: matrix(flags(false, false, true)),
            }),
        ).toBe(true);
    });

    it("is true when the matrix has no Access Management row", () => {
        expect(losesRolesAccess({ active: true, matrix: matrix() })).toBe(true);
    });
});

describe("ROLES_MODULE", () => {
    // A renamed module key must move the route guard, the self lockout check
    // and the <Can> wrappers together.
    it("is the module the role routes need", () => {
        const needs = (path: string) =>
            ROUTE_PERMISSIONS.find(route => route.path === path)?.access;

        expect(needs("/roles")).toEqual({ anyOf: [`${ROLES_MODULE}.read`] });
        expect(needs("/roles/new")).toEqual({ anyOf: [ROLES_CONFIGURE] });
        expect(needs("/roles/edit")).toEqual({ anyOf: [ROLES_CONFIGURE] });
    });
});
