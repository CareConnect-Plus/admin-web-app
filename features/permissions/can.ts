import type { Permission, PermissionCheck } from "@/features/permissions/types";

/**
 * Answers "can this admin do X". Pure, so it works anywhere. An empty
 * `anyOf` or `allOf` is always false.
 */
export function can(
    permissions: readonly Permission[],
    check: PermissionCheck,
): boolean {
    if (typeof check === "string") {
        return permissions.includes(check);
    }
    const holds = (permission: Permission) => permissions.includes(permission);
    if ("allOf" in check)
        return check.allOf.length > 0 && check.allOf.every(holds);
    return check.anyOf.some(holds);
}
