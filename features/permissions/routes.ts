import { can } from "@/features/permissions/can";
import type { Permission, PermissionRule } from "@/features/permissions/types";
import type { Portal } from "@/lib/api/types";

export type RouteAccess = "allow" | "deny" | "unmapped";

type RoutePermission = {
    path: string;
    access: "signed-in" | PermissionRule;
    /** The portals this section belongs to (spec 0004). Checked before `access`. */
    portals: readonly Portal[];
};

const BOTH: readonly Portal[] = ["TENANT", "PLATFORM"];
const TENANT: readonly Portal[] = ["TENANT"];
const PLATFORM: readonly Portal[] = ["PLATFORM"];

/** One route entry that needs `<module>.read` (spec 0005, Route permission map). */
function needs(
    path: string,
    permission: Permission,
    portals: readonly Portal[],
): RoutePermission {
    return { path, access: { anyOf: [permission] }, portals };
}

/**
 * What each protected section needs, and which portals it belongs to. Each
 * section needs its module's `read`. The longest matching path wins, and a
 * page with no entry is denied (fail closed). The sidebar is built from this
 * map too (spec 0004), so renaming a section means updating this map and
 * `features/shell/nav.ts` together.
 */
export const ROUTE_PERMISSIONS: readonly RoutePermission[] = [
    { path: "/", access: "signed-in", portals: BOTH },
    // Your own account, whatever your role (spec 0033). Opened from the header menu.
    { path: "/profile", access: "signed-in", portals: BOTH },
    // The Figma People & Care section: patient records (spec 0031).
    needs("/patients", "PATIENT_CARE.read", TENANT),
    // Page level only (no nav item): adding and editing patients and care plans.
    needs("/patients/new", "PATIENT_CARE.write", TENANT),
    needs("/patients/edit", "PATIENT_CARE.write", TENANT),
    needs("/patients/care-plan", "PATIENT_CARE.write", TENANT),
    // Placeholders with no sidebar entry since spec 0031.
    needs("/kyc", "CARE_STAFF.read", TENANT),
    needs("/users", "CARE_STAFF.read", TENANT),
    needs("/supervisors", "CARE_STAFF.read", TENANT),
    // The Figma Staff Management sections: staff and staff types (spec 0012).
    needs("/staff", "CARE_STAFF.read", TENANT),
    // The Figma Visits & Operations sections: visits and the live map (spec 0017).
    needs("/visits", "VISITS_OPERATIONS.read", TENANT),
    needs("/incidents", "VISITS_OPERATIONS.read", TENANT),
    needs("/matching", "VISITS_OPERATIONS.read", TENANT),
    needs("/devices", "VISITS_OPERATIONS.read", TENANT),
    needs("/intake", "CLINICAL_MANAGEMENT.read", TENANT),
    needs("/emar", "CLINICAL_MANAGEMENT.read", TENANT),
    // The Figma Clinical Management sections (spec 0011).
    needs("/clinical", "CLINICAL_MANAGEMENT.read", TENANT),
    needs("/finance", "FINANCE.read", TENANT),
    // Page level only (no nav item): creating and editing finance records (spec 0010).
    needs("/finance/invoices/new", "FINANCE.write", TENANT),
    needs("/finance/invoices/edit", "FINANCE.write", TENANT),
    needs("/finance/deductions/new", "FINANCE.write", TENANT),
    needs("/finance/deductions/edit", "FINANCE.write", TENANT),
    needs("/payroll", "FINANCE.read", TENANT),
    needs("/fx", "FINANCE.read", TENANT),
    needs("/gateways", "FINANCE.read", TENANT),
    // The Figma Training & LMS sections: courses and the matrix (spec 0030).
    needs("/training", "TRAINING_LMS.read", TENANT),
    // Page level only (no nav item): creating and editing courses.
    needs("/training/courses/new", "TRAINING_LMS.write", TENANT),
    needs("/training/courses/edit", "TRAINING_LMS.write", TENANT),
    // The Figma Compliance sections: consent audit log and NDPR report (spec 0013).
    needs("/compliance", "COMPLIANCE.read", TENANT),
    // The Figma Communication sections: safeguarding logs and internal messaging (spec 0015).
    needs("/communication", "COMMUNICATION.read", TENANT),
    // Page level: the Clinical Manager signs flags off, so clinical read opens it too (spec 0015).
    {
        path: "/communication/safeguarding",
        access: { anyOf: ["COMMUNICATION.read", "CLINICAL_MANAGEMENT.read"] },
        portals: TENANT,
    },
    // The Figma Support section, opened from the header headset (spec 0016).
    needs("/support", "SUPPORT.read", TENANT),
    // The Figma Reports sections: satisfaction rating, operational & care (spec 0014).
    needs("/reports", "REPORTS_ANALYTICS.read", TENANT),
    needs("/roles", "ACCESS_MANAGEMENT.read", BOTH),
    // Page level only (no nav item): creating and editing roles (spec 0007 AC-16).
    needs("/roles/new", "ACCESS_MANAGEMENT.configure", BOTH),
    needs("/roles/edit", "ACCESS_MANAGEMENT.configure", BOTH),
    needs("/admins", "ACCESS_MANAGEMENT.read", BOTH),
    needs("/settings/sessions", "ACCESS_MANAGEMENT.read", BOTH),
    // Platform wide values, so never on the tenant portal (spec 0019).
    needs("/settings/system-parameters", "SYSTEM_CONFIGURATION.read", PLATFORM),
    // Also covers /settings/staff and /settings/notifications.
    needs("/settings", "SYSTEM_CONFIGURATION.read", BOTH),
    // Platform defaults that tenants inherit, so platform only (spec 0018).
    needs(
        "/settings/regulatory-compliance",
        "SYSTEM_CONFIGURATION.read",
        PLATFORM,
    ),
    // Every organisation, for Super Admins only (spec 0029).
    needs("/tenants", "TENANT_MANAGEMENT.read", PLATFORM),
    // Page level only (no nav item): provisioning and editing a tenant.
    // Provisioning also chooses a plan, so it needs to read them (AC-4).
    {
        path: "/tenants/new",
        access: {
            allOf: ["TENANT_MANAGEMENT.write", "SUBSCRIPTION_BILLING.read"],
        },
        portals: PLATFORM,
    },
    needs("/tenants/edit", "TENANT_MANAGEMENT.write", PLATFORM),
    // Billing rates and one plan's rate, for Super Admins only (spec 0025).
    needs("/billing", "SUBSCRIPTION_BILLING.read", PLATFORM),
    // The Figma Subscription Plans page, for Super Admins only (spec 0022).
    needs("/plans", "SUBSCRIPTION_BILLING.read", PLATFORM),
    // The Figma Subscription Renewals page (spec 0021).
    needs("/renewals", "SUBSCRIPTION_BILLING.read", PLATFORM),
    needs("/monitoring", "PLATFORM_MONITORING.read", PLATFORM),
    // Cross tenant metrics, under Platform Monitoring in the contract (spec 0023).
    needs("/metrics", "PLATFORM_MONITORING.read", PLATFORM),
    // The platform audit log, under Platform Monitoring in the contract (spec 0020).
    needs("/audit", "PLATFORM_MONITORING.read", PLATFORM),
    // The Figma platform Communications section, apart from the tenant
    // `/communication` (spec 0026).
    needs("/announcements", "SYSTEM_CONFIGURATION.read", PLATFORM),
    needs("/notification-templates", "SYSTEM_CONFIGURATION.read", PLATFORM),
    // Page level only (no nav item): creating and editing templates.
    needs(
        "/notification-templates/new",
        "SYSTEM_CONFIGURATION.write",
        PLATFORM,
    ),
    needs(
        "/notification-templates/edit",
        "SYSTEM_CONFIGURATION.write",
        PLATFORM,
    ),
    // Tickets tenants escalated to L3, for Super Admins only (spec 0027). Not the
    // tenant portal's /support.
    needs("/escalations", "SUPPORT_ESCALATION.read", PLATFORM),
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
    portal: Portal,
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

/** The two public sign in routes, one per portal (spec 0002 AC-1). */
export const SIGN_IN_PATHS = {
    TENANT: "/sign-in",
    PLATFORM: "/platform/sign-in",
} as const satisfies Record<Portal, string>;

/** The sign in route for an admin of `portal`. */
export function signInPathFor(portal: Portal): string {
    return SIGN_IN_PATHS[portal];
}

/** True for either sign in route, or any path under one. */
export function isSignInPath(pathname: string): boolean {
    const path = normalisePath(pathname);
    if (path === null) return false;
    return Object.values(SIGN_IN_PATHS).some(route => matches(path, route));
}

/**
 * The sign in route for a signed out visit to `pathname`: platform sign in
 * when the section it falls under belongs only to the Platform portal, else
 * the organisation sign in (spec 0002 AC-16).
 */
export function signInPathForRoute(pathname: string): string {
    const path = normalisePath(pathname);
    if (path === null) return SIGN_IN_PATHS.TENANT;

    let best: RoutePermission | null = null;
    for (const route of ROUTE_PERMISSIONS) {
        if (
            matches(path, route.path) &&
            (best === null || route.path.length > best.path.length)
        ) {
            best = route;
        }
    }

    const platformOnly =
        best !== null &&
        best.portals.length > 0 &&
        best.portals.every(portal => portal === "PLATFORM");
    return platformOnly ? SIGN_IN_PATHS.PLATFORM : SIGN_IN_PATHS.TENANT;
}

// Control characters: code below 32, or 127.
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Where to land after sign in. `next` is used only when it is an internal
 * path, not either sign in route, and one this admin may open. Otherwise
 * home. This closes the open redirect risk on `next`.
 */
export function resolvePostSignInPath(
    next: string | null,
    permissions: readonly Permission[],
    portal: Portal,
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
    if (isSignInPath(url.pathname)) return "/";
    if (resolveRouteAccess(url.pathname, permissions, portal) !== "allow")
        return "/";

    return url.pathname + url.search + url.hash;
}
