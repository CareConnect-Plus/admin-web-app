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

/** Every permission: each module crossed with each level, 42 names. */
export const PERMISSIONS: readonly Permission[] = MODULE_KEYS.flatMap(module =>
    ACCESS_LEVELS.map(level => `${module}.${level}` as const),
);

/** One permission, or "at least one of these". */
export type PermissionCheck = Permission | { anyOf: readonly Permission[] };
