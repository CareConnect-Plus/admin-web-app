import type { AccessLevel } from "@/features/permissions/modules";
import type {
    MatrixFlags,
    MatrixValues,
    ModulePermission,
    PermissionModule,
    RoleDetail,
    RoleFormValues,
    RoleInput,
} from "@/features/roles/types";

/*
 * The Read, Write and Configure matrix (spec 0007). Rows always come from
 * `GET /roles/modules`; no module key list is hardcoded here.
 */

export const NO_FLAGS: MatrixFlags = {
    read: false,
    write: false,
    configure: false,
};

/**
 * A role's flags laid over the module list (spec 0007 Value sourcing): a
 * module the role does not list is all false, and a key the role holds that
 * the module list no longer has is dropped.
 */
export function matrixValues(
    modules: readonly PermissionModule[],
    permissions: readonly ModulePermission[],
): MatrixValues {
    const byKey = new Map(permissions.map(p => [p.module, p]));
    return Object.fromEntries(
        modules.map(({ key }) => {
            const granted = byKey.get(key);
            return [
                key,
                granted
                    ? {
                          read: granted.read,
                          write: granted.write,
                          configure: granted.configure,
                      }
                    : NO_FLAGS,
            ];
        }),
    );
}

/**
 * One box ticked or unticked (AC-6). Ticking Write or Configure ticks Read.
 * Unticking Read clears all three. Write and Configure never touch each other.
 */
export function toggleFlag(
    flags: MatrixFlags,
    level: AccessLevel,
    checked: boolean,
): MatrixFlags {
    if (level === "read") {
        return checked ? { ...flags, read: true } : NO_FLAGS;
    }
    return checked
        ? { ...flags, [level]: true, read: true }
        : { ...flags, [level]: false };
}

/** True when at least one box in the matrix is ticked (AC-7). */
export function hasAnyFlag(matrix: MatrixValues): boolean {
    return Object.values(matrix).some(
        flags => flags.read || flags.write || flags.configure,
    );
}

/** A blank create form: active, nothing ticked, one row per module (AC-5). */
export function emptyRoleForm(
    modules: readonly PermissionModule[],
): RoleFormValues {
    return {
        name: "",
        description: "",
        active: true,
        matrix: matrixValues(modules, []),
    };
}

/** The edit form, opened with the role's current values (AC-9). */
export function roleFormFromDetail(
    role: RoleDetail,
    modules: readonly PermissionModule[],
): RoleFormValues {
    return {
        name: role.name,
        description: role.description,
        active: role.status === "ACTIVE",
        matrix: matrixValues(modules, role.permissions),
    };
}

/**
 * The POST or PUT body (AC-8, AC-9): trimmed text, the status, and only the
 * rows with a ticked flag. Write or Configure always carries Read, so a UI bug
 * cannot send one without the other, and a key not in the module list is
 * never sent.
 */
export function toRoleInput(
    values: RoleFormValues,
    modules: readonly PermissionModule[],
): RoleInput {
    return {
        name: values.name.trim(),
        description: values.description.trim(),
        status: values.active ? "ACTIVE" : "INACTIVE",
        permissions: modules.flatMap(({ key }) => {
            const flags = values.matrix[key];
            if (!flags || !(flags.read || flags.write || flags.configure)) {
                return [];
            }
            return [
                {
                    module: key,
                    read: true,
                    write: flags.write,
                    configure: flags.configure,
                },
            ];
        }),
    };
}

function sameFlags(a: MatrixFlags | undefined, b: MatrixFlags | undefined) {
    const x = a ?? NO_FLAGS;
    const y = b ?? NO_FLAGS;
    return (
        x.read === y.read && x.write === y.write && x.configure === y.configure
    );
}

/**
 * Whether the form differs from where it started (AC-9, AC-10). A row with
 * nothing ticked equals a missing row, so ticking a box and unticking it
 * again is no change.
 */
export function isRoleFormDirty(
    initial: RoleFormValues,
    values: RoleFormValues,
): boolean {
    if (
        initial.name !== values.name ||
        initial.description !== values.description ||
        initial.active !== values.active
    ) {
        return true;
    }
    const keys = new Set([
        ...Object.keys(initial.matrix),
        ...Object.keys(values.matrix),
    ]);
    return [...keys].some(
        key => !sameFlags(initial.matrix[key], values.matrix[key]),
    );
}
