import {
    ACCESS_LEVELS,
    MODULE_KEYS,
    type AccessLevel,
    type ModuleKey,
} from "@/features/permissions/modules";

/**
 * A permission is a module plus an access level, `<MODULE>.<level>` (spec
 * 0005). `flattenModuleAccess` builds them from `/auth/me`.
 */
export type Permission = `${ModuleKey}.${AccessLevel}`;

/** Every permission: each module crossed with each level, 51 names. */
export const PERMISSIONS: readonly Permission[] = MODULE_KEYS.flatMap(module =>
    ACCESS_LEVELS.map(level => `${module}.${level}` as const),
);

/** "At least one of these", or "every one of these". */
export type PermissionRule =
    { anyOf: readonly Permission[] } | { allOf: readonly Permission[] };

/** One permission, or a rule over several. */
export type PermissionCheck = Permission | PermissionRule;
