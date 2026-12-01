import type { AdminPortal } from "@/features/auth/types";
import { can } from "@/features/permissions/can";
import type { Permission } from "@/features/permissions/types";

export type RouteAccess = "allow" | "deny" | "unmapped";

type RoutePermission = {
    path: string;
    access: "signed-in" | { anyOf: readonly Permission[] };
    /** The portals this section belongs to (spec 0004). Checked before `access`. */
    portals: readonly AdminPortal[];
};

const BOTH: readonly AdminPortal[] = ["tenant", "platform"];
const TENANT: readonly AdminPortal[] = ["tenant"];
const PLATFORM: readonly AdminPortal[] = ["platform"];

/**
 * What each protected section needs, and which portals it belongs to. The
 * longest matching path wins, and a page with no entry is denied (fail
 * closed). The sidebar is built from this map too (spec 0004), so renaming a
 * section means updating this map and `features/shell/nav.ts` together.
 */
export const ROUTE_PERMISSIONS: readonly RoutePermission[] = [
    { path: "/", access: "signed-in", portals: BOTH },
    { path: "/kyc", access: { anyOf: ["kyc.view"] }, portals: TENANT },
    { path: "/users", access: { anyOf: ["users.view"] }, portals: TENANT },
    { path: "/roles", access: { anyOf: ["roles.view"] }, portals: BOTH },
    { path: "/admins", access: { anyOf: ["admins.view"] }, portals: BOTH },
    {
        path: "/supervisors",
        access: { anyOf: ["supervisors.view"] },
        portals: TENANT,
    },
    { path: "/intake", access: { anyOf: ["intake.view"] }, portals: TENANT },
    { path: "/plans", access: { anyOf: ["plans.view"] }, portals: TENANT },
    { path: "/visits", access: { anyOf: ["visits.view"] }, portals: TENANT },
    {
        path: "/incidents",
        access: { anyOf: ["incidents.view"] },
        portals: TENANT,
    },
    { path: "/emar", access: { anyOf: ["emar.view"] }, portals: TENANT },
    {
        path: "/matching",
        access: { anyOf: ["matching.view"] },
        portals: TENANT,
    },
    { path: "/devices", access: { anyOf: ["devices.view"] }, portals: TENANT },
    { path: "/finance", access: { anyOf: ["finance.view"] }, portals: TENANT },
    { path: "/payroll", access: { anyOf: ["payroll.view"] }, portals: TENANT },
    { path: "/fx", access: { anyOf: ["fx.view"] }, portals: TENANT },
    {
        path: "/gateways",
        access: { anyOf: ["gateways.view"] },
        portals: TENANT,
    },
    { path: "/audit", access: { anyOf: ["audit.view"] }, portals: TENANT },
    { path: "/reports", access: { anyOf: ["reports.view"] }, portals: TENANT },
    {
        path: "/analytics",
        access: { anyOf: ["analytics.view"] },
        portals: TENANT,
    },
    { path: "/tickets", access: { anyOf: ["tickets.view"] }, portals: TENANT },
    { path: "/settings", access: { anyOf: ["config.view"] }, portals: BOTH },
    {
        path: "/tenants",
        access: { anyOf: ["tenants.view"] },
        portals: PLATFORM,
    },
    {
        path: "/billing",
        access: { anyOf: ["billing.view"] },
        portals: PLATFORM,
    },
    {
        path: "/monitoring",
        access: { anyOf: ["monitoring.view"] },
        portals: PLATFORM,
    },
    {
        path: "/escalations",
        access: { anyOf: ["escalations.view"] },
        portals: PLATFORM,
    },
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

/**
 * Decides whether an admin in `portal` holding `permissions` may open
 * `pathname`. A section outside the admin's portal is denied whatever the
 * permissions, so a Tenant Super Admin never reaches a Platform page.
 */
export function resolveRouteAccess(
    pathname: string,
    permissions: readonly Permission[],
    portal: AdminPortal,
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
    if (!best.portals.includes(portal)) return "deny";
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
    portal: AdminPortal,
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
    if (resolveRouteAccess(url.pathname, permissions, portal) !== "allow")
        return "/";

    return url.pathname + url.search + url.hash;
}
