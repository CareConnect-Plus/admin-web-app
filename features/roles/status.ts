import type { BadgeTone } from "@/components/ui/badge";
import type { ModuleKey } from "@/features/permissions/modules";
import type { Permission } from "@/features/permissions/types";
import type { MatrixValues, RoleStatus } from "@/features/roles/types";

/** Role status words and tones (spec 0007 AC-3): Active is success, Inactive neutral. */
export const ROLE_STATUS_BADGE: Record<
    RoleStatus,
    { label: string; tone: BadgeTone }
> = {
    ACTIVE: { label: "Active", tone: "success" },
    INACTIVE: { label: "Inactive", tone: "neutral" },
};

/**
 * The warning before a role with holders goes inactive (spec 0007 AC-13),
 * from the edit save (AC-9) or the status switch.
 */
export function deactivateWarning(name: string, holders: number) {
    return {
        title: "Deactivate role?",
        description: `${holders} ${holders === 1 ? "admin holds" : "admins hold"} ${name}. They lose its permissions until you reactivate it, and the role can't be assigned while inactive.`,
        confirmLabel: "Deactivate",
    };
}

/** The warning before a change to your own role removes your access (AC-17). */
export const SELF_LOCKOUT_WARNING = {
    title: "You'll lose access to Roles",
    description:
        "This change removes your own access to manage roles. Another admin will need to restore it.",
    confirmLabel: "Save anyway",
};

/**
 * The module whose Read opens the role pages and whose Configure allows
 * role writes. The `/roles` entries in `ROUTE_PERMISSIONS` use the same key,
 * and a test keeps the two in step.
 */
export const ROLES_MODULE = "ACCESS_MANAGEMENT" satisfies ModuleKey;

/** What the role write controls need, for `<Can>` (AC-16). */
export const ROLES_CONFIGURE: Permission = `${ROLES_MODULE}.configure`;

/**
 * Whether a change to your own role takes away your access to Roles (AC-17):
 * Access Management Read or Configure left unticked, or the role inactive.
 */
export function losesRolesAccess(change: {
    active: boolean;
    matrix?: MatrixValues;
}): boolean {
    if (!change.active) return true;
    if (!change.matrix) return false;
    const access = change.matrix[ROLES_MODULE];
    return !access?.read || !access.configure;
}

/** Shown on Edit, Delete and the status switch of a built in role (AC-15). */
export const BUILT_IN_REASON = "Built in roles cannot be changed";
