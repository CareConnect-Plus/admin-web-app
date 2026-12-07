"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";

import {
    selectIsAuthenticated,
    selectPermissions,
    selectPortal,
} from "@/features/auth/reducer/authSlice";
import {
    resolveRouteAccess,
    signInPathForRoute,
} from "@/features/permissions/routes";
import { notify } from "@/lib/notify";
import { useAppSelector } from "@/redux/hook";

export const ACCESS_DENIED_MESSAGE = "You do not have access to that page.";

/**
 * Guards every page under `app/(admin)/`. Signed out visitors go to sign in
 * (and come back via `next`); admins without access go home with a message.
 * Renders nothing until it allows. This is a convenience for the admin, not a
 * security boundary: the API checks every call again.
 */
export function AdminGuard({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const permissions = useAppSelector(selectPermissions);
    const portal = useAppSelector(selectPortal);

    const wasAuthenticated = React.useRef(false);
    const lastDeniedPath = React.useRef<string | null>(null);

    const access =
        isAuthenticated && portal
            ? resolveRouteAccess(pathname, permissions, portal)
            : null;

    React.useEffect(() => {
        if (!isAuthenticated) {
            if (wasAuthenticated.current) {
                // Whatever signed the admin out does the navigating (AC-14).
                wasAuthenticated.current = false;
                lastDeniedPath.current = null;
                return;
            }
            const next = pathname + window.location.search;
            router.replace(
                `${signInPathForRoute(pathname)}?next=${encodeURIComponent(next)}`,
            );
            return;
        }

        wasAuthenticated.current = true;
        // A signed in admin always has a portal; "deny" is the safe fallback.
        const decision = portal
            ? resolveRouteAccess(pathname, permissions, portal)
            : "deny";

        if (decision === "allow") {
            lastDeniedPath.current = null;
            return;
        }

        router.replace("/");
        if (lastDeniedPath.current === pathname) return;
        lastDeniedPath.current = pathname;

        notify.info(ACCESS_DENIED_MESSAGE);
        if (decision === "unmapped" && process.env.NODE_ENV === "development") {
            console.warn(
                `[permissions] No ROUTE_PERMISSIONS entry for ${pathname}. Access denied.`,
            );
        }
    }, [isAuthenticated, pathname, permissions, portal, router]);

    return access === "allow" ? children : null;
}
