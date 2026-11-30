import type { Permission, PermissionCheck } from "@/features/permissions/types";

/**
 * Answers "can this admin do X". Pure, so it works anywhere. An empty
 * `anyOf` is always false.
 */
export function can(
    permissions: readonly Permission[],
    check: PermissionCheck,
): boolean {
    if (typeof check === "string") {
        return permissions.includes(check);
    }
    return check.anyOf.some(permission => permissions.includes(permission));
}
