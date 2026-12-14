import type { ModuleAccess } from "@/features/auth/types";
import { ACCESS_LEVELS, isModuleKey } from "@/features/permissions/modules";
import type { Permission } from "@/features/permissions/types";

const warnedModules = new Set<string>();

/** Lets tests see each warning again. */
export function resetUnknownModuleWarnings() {
    warnedModules.clear();
}

/**
 * Turns the module matrix from `/auth/me` into permission names: one
 * `<MODULE>.<level>` for each flag that is `true`, in API order, with no
 * duplicates. Write or configure also grants read, as the contract says
 * (spec 0009 AC-5); neither implies the other. A module the app does not know
 * grants nothing (fail closed), and outside production it is logged once per
 * key.
 */
export function flattenModuleAccess(
    access: readonly ModuleAccess[],
): Permission[] {
    const permissions = new Set<Permission>();
    for (const entry of access) {
        if (!isModuleKey(entry.module)) {
            if (
                process.env.NODE_ENV !== "production" &&
                !warnedModules.has(entry.module)
            ) {
                warnedModules.add(entry.module);
                console.warn(
                    `[permissions] Unknown module ${entry.module} from the API. Ignored.`,
                );
            }
            continue;
        }
        const granted = new Set<(typeof ACCESS_LEVELS)[number]>();
        if (entry.read || entry.write || entry.configure) granted.add("read");
        if (entry.write) granted.add("write");
        if (entry.configure) granted.add("configure");
        for (const level of ACCESS_LEVELS) {
            if (granted.has(level)) {
                permissions.add(`${entry.module}.${level}`);
            }
        }
    }
    return [...permissions];
}
