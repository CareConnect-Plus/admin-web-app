import { selectPortal } from "@/features/auth/reducer/authSlice";
import { store } from "@/redux/store";

/**
 * The portal scoped API path (spec 0006 AC-14): `/api/v1/admin/sys<path>` for
 * a `PLATFORM` admin, `/api/v1/admin/tenant<path>` for a `TENANT` admin. It
 * reads the portal when the call runs, and throws when no one is signed in.
 * `auth` calls do not use it: their paths are the same for both portals.
 */
export function adminPath(
    path: string,
    getState: () => Parameters<typeof selectPortal>[0] = store.getState,
): string {
    const portal = selectPortal(getState());
    if (!portal) {
        throw new Error("adminPath needs a signed in admin.");
    }
    const scope = portal === "PLATFORM" ? "sys" : "tenant";
    const suffix = path.startsWith("/") ? path : `/${path}`;
    return `/api/v1/admin/${scope}${suffix}`;
}
