import { describe, expect, it } from "vitest";

import {
    emptyRoleForm,
    hasAnyFlag,
    isRoleFormDirty,
    matrixValues,
    roleFormFromDetail,
    toggleFlag,
    toRoleInput,
} from "@/features/roles/matrix";
import type {
    MatrixFlags,
    ModulePermission,
    RoleDetail,
} from "@/features/roles/types";

// covers: spec 0007 AC-5 (blank form), AC-6 (flag rules), AC-7 (at least one
// flag), AC-8 (payload), AC-9 (edit values, unknown keys dropped), AC-11 and
// Value sourcing (matrix values matched by module key)

const MODULES = [
    { key: "CARE_STAFF", label: "Care & Staff" },
    { key: "FINANCE", label: "Finance" },
] as const;

const grant = (
    module: string,
    read: boolean,
    write = false,
    configure = false,
): ModulePermission => ({
    // A key the wire enum may not list yet: matching is by key alone.
    module: module as ModulePermission["module"],
    label: module,
    read,
    write,
    configure,
});

const flags = (
    read: boolean,
    write = false,
    configure = false,
): MatrixFlags => ({
    read,
    write,
    configure,
});

describe("matrixValues", () => {
    it("lays the role's flags over the module list by key", () => {
        expect(matrixValues(MODULES, [grant("FINANCE", true, true)])).toEqual({
            CARE_STAFF: flags(false),
            FINANCE: flags(true, true),
        });
    });

    it("drops a key the module list no longer has", () => {
        const values = matrixValues(MODULES, [
            grant("RETIRED", true, true, true),
        ]);
        expect(Object.keys(values)).toEqual(["CARE_STAFF", "FINANCE"]);
    });

    it("gives an empty module list an empty matrix", () => {
        expect(matrixValues([], [grant("FINANCE", true)])).toEqual({});
    });
});

describe("toggleFlag", () => {
    it("ticks Read when Write or Configure is ticked", () => {
        expect(toggleFlag(flags(false), "write", true)).toEqual(
            flags(true, true),
        );
        expect(toggleFlag(flags(false), "configure", true)).toEqual(
            flags(true, false, true),
        );
    });

    it("clears all three when Read is unticked", () => {
        expect(toggleFlag(flags(true, true, true), "read", false)).toEqual(
            flags(false),
        );
    });

    it("never lets Write and Configure tick or clear each other", () => {
        expect(toggleFlag(flags(true, true), "configure", true)).toEqual(
            flags(true, true, true),
        );
        expect(toggleFlag(flags(true, true, true), "write", false)).toEqual(
            flags(true, false, true),
        );
    });

    it("ticks Read alone", () => {
        expect(toggleFlag(flags(false), "read", true)).toEqual(flags(true));
    });
});

describe("hasAnyFlag", () => {
    it("is false for an untouched matrix and true once a box is ticked", () => {
        const blank = emptyRoleForm(MODULES).matrix;
        expect(hasAnyFlag(blank)).toBe(false);
        expect(hasAnyFlag({ ...blank, FINANCE: flags(true) })).toBe(true);
    });
});

describe("emptyRoleForm", () => {
    it("starts active with every module unticked", () => {
        expect(emptyRoleForm(MODULES)).toEqual({
            name: "",
            description: "",
            active: true,
            matrix: { CARE_STAFF: flags(false), FINANCE: flags(false) },
        });
    });
});

describe("roleFormFromDetail", () => {
    it("opens with the role's values and drops unknown keys", () => {
        const role = {
            name: "KYC Officer",
            description: "Checks documents.",
            status: "INACTIVE",
            permissions: [
                grant("CARE_STAFF", true, true),
                grant("RETIRED", true),
            ],
        } as RoleDetail;

        expect(roleFormFromDetail(role, MODULES)).toEqual({
            name: "KYC Officer",
            description: "Checks documents.",
            active: false,
            matrix: { CARE_STAFF: flags(true, true), FINANCE: flags(false) },
        });
    });
});

describe("toRoleInput", () => {
    const base = {
        name: "  Care Coordinator ",
        description: " Runs the rota.  ",
        active: true,
        matrix: { CARE_STAFF: flags(true, true), FINANCE: flags(false) },
    };

    it("trims the text, maps the status and sends only ticked rows", () => {
        expect(toRoleInput(base, MODULES)).toEqual({
            name: "Care Coordinator",
            description: "Runs the rota.",
            status: "ACTIVE",
            permissions: [
                {
                    module: "CARE_STAFF",
                    read: true,
                    write: true,
                    configure: false,
                },
            ],
        });
    });

    it("sends INACTIVE when the switch is off", () => {
        expect(toRoleInput({ ...base, active: false }, MODULES).status).toBe(
            "INACTIVE",
        );
    });

    it("adds Read to a row that somehow has Write without it", () => {
        const input = toRoleInput(
            { ...base, matrix: { FINANCE: flags(false, false, true) } },
            MODULES,
        );
        expect(input.permissions).toEqual([
            { module: "FINANCE", read: true, write: false, configure: true },
        ]);
    });

    it("never sends a key that is not in the module list", () => {
        const input = toRoleInput(
            { ...base, matrix: { ...base.matrix, RETIRED: flags(true) } },
            MODULES,
        );
        expect(input.permissions?.map(p => p.module)).toEqual(["CARE_STAFF"]);
    });
});

describe("isRoleFormDirty", () => {
    const initial = emptyRoleForm(MODULES);

    it("is false for the untouched form", () => {
        expect(isRoleFormDirty(initial, initial)).toBe(false);
    });

    it("treats an all unticked row as no change", () => {
        expect(
            isRoleFormDirty(
                { ...initial, matrix: {} },
                { ...initial, matrix: { FINANCE: flags(false) } },
            ),
        ).toBe(false);
    });

    it("sees a ticked box, a new name and the switch", () => {
        expect(
            isRoleFormDirty(initial, {
                ...initial,
                matrix: { ...initial.matrix, FINANCE: flags(true) },
            }),
        ).toBe(true);
        expect(isRoleFormDirty(initial, { ...initial, name: "A" })).toBe(true);
        expect(isRoleFormDirty(initial, { ...initial, active: false })).toBe(
            true,
        );
    });
});
