import { can } from "@/features/permissions/can";
import type { Permission } from "@/features/permissions/types";

export type RouteAccess = "allow" | "deny" | "unmapped";

type RoutePermission = {
    path: string;
    access: "signed-in" | { anyOf: readonly Permission[] };
};

/**
 * What each protected section needs. The longest matching path wins, and a
 * page with no entry is denied (fail closed). Renaming a section means
 * updating this map in the same change.
 */
export const ROUTE_PERMISSIONS: readonly RoutePermission[] = [
    { path: "/", access: "signed-in" },
    { path: "/kyc", access: { anyOf: ["kyc.view"] } },
    { path: "/users", access: { anyOf: ["users.view"] } },
    { path: "/roles", access: { anyOf: ["roles.view"] } },
    { path: "/admins", access: { anyOf: ["admins.view"] } },
    { path: "/supervisors", access: { anyOf: ["supervisors.view"] } },
    { path: "/intake", access: { anyOf: ["intake.view"] } },
    { path: "/plans", access: { anyOf: ["plans.view"] } },
    { path: "/visits", access: { anyOf: ["visits.view"] } },
    { path: "/incidents", access: { anyOf: ["incidents.view"] } },
    { path: "/emar", access: { anyOf: ["emar.view"] } },
    { path: "/matching", access: { anyOf: ["matching.view"] } },
    { path: "/devices", access: { anyOf: ["devices.view"] } },
    { path: "/finance", access: { anyOf: ["finance.view"] } },
    { path: "/payroll", access: { anyOf: ["payroll.view"] } },
    { path: "/fx", access: { anyOf: ["fx.view"] } },
    { path: "/gateways", access: { anyOf: ["gateways.view"] } },
    { path: "/audit", access: { anyOf: ["audit.view"] } },
    { path: "/reports", access: { anyOf: ["reports.view"] } },
    { path: "/analytics", access: { anyOf: ["analytics.view"] } },
    { path: "/tickets", access: { anyOf: ["tickets.view"] } },
    { path: "/settings", access: { anyOf: ["config.view"] } },
];

/** Drops `?` and `#` onwards, a trailing `/`, and decodes. Null on a bad escape. */
function normalisePath(pathname: string): string | null {
    let path = pathname.split(/[?#]/, 1)[0];
    if (path.length > 1 && path.endsWith("/")) {
        path = path.slice(0, -1);
    }
    try {
        return decodeURIComponent(path);
    } catch {
        return null;
    }
}

/** Whole segment prefix match; `/` matches only itself. */
function matches(path: string, routePath: string): boolean {
    if (routePath === "/") return path === "/";
    return path === routePath || path.startsWith(`${routePath}/`);
}

/** Decides whether an admin holding `permissions` may open `pathname`. */
export function resolveRouteAccess(
    pathname: string,
    permissions: readonly Permission[],
): RouteAccess {
    const path = normalisePath(pathname);
    if (path === null) return "deny";

    let best: RoutePermission | null = null;
    for (const route of ROUTE_PERMISSIONS) {
        if (
            matches(path, route.path) &&
            (best === null || route.path.length > best.path.length)
        ) {
            best = route;
        }
    }

    if (best === null) return "unmapped";
    if (best.access === "signed-in") return "allow";
    return can(permissions, best.access) ? "allow" : "deny";
}

// Control characters: code below 32, or 127.
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Where to land after sign in. `next` is used only when it is an internal
 * path, not the sign in page itself, and one this admin may open. Otherwise
 * home. This closes the open redirect risk on `next`.
 */
export function resolvePostSignInPath(
    next: string | null,
    permissions: readonly Permission[],
): string {
    if (
        !next ||
        !next.startsWith("/") ||
        next.startsWith("//") ||
        next.includes("\\") ||
        CONTROL_CHARS.test(next)
    ) {
        return "/";
    }

    let url: URL;
    try {
        url = new URL(next, "http://x");
    } catch {
        return "/";
    }

    if (url.origin !== "http://x") return "/";
    if (url.pathname === "/sign-in" || url.pathname.startsWith("/sign-in/")) {
        return "/";
    }
    if (resolveRouteAccess(url.pathname, permissions) !== "allow") return "/";

    return url.pathname + url.search + url.hash;
}
