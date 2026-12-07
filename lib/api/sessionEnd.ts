import type { QueryClient } from "@tanstack/react-query";

import { logout } from "@/features/auth/reducer/authSlice";
import {
    isSignInPath,
    signInPathFor,
    signInPathForRoute,
} from "@/features/permissions/routes";
import { MESSAGES } from "@/lib/api/errors";
import { clearSession, sessionGeneration } from "@/lib/api/session";
import type { Portal } from "@/lib/api/types";
import { notify } from "@/lib/notify";

/*
 * Ends the session when a refresh fails (spec 0006 AC-6). It needs the router,
 * the query client, the store's dispatch and a way to read the admin's portal,
 * which `ApiProvider` registers on mount. It runs once per ending, however
 * many calls failed together.
 */

type SessionEndDeps = {
    replace: (href: string) => void;
    queryClient: QueryClient;
    dispatch: (action: ReturnType<typeof logout>) => unknown;
    /** The signed in admin's portal, read before `logout` clears it (spec 0002 AC-16). */
    getPortal?: () => Portal | null;
};

let deps: SessionEndDeps | null = null;
/** The session generation right after the last ending. */
let endedAt: number | null = null;

export function registerSessionEnd(next: SessionEndDeps): () => void {
    deps = next;
    return () => {
        if (deps === next) deps = null;
    };
}

/**
 * The sign in route for `portal` (else the one the current path belongs to),
 * with `?next=<path and query>`; plain when already on a sign in route.
 */
export function signInHref(portal?: Portal | null): string {
    if (typeof window === "undefined") {
        return portal ? signInPathFor(portal) : signInPathForRoute("/");
    }
    const { pathname, search } = window.location;
    const route = portal ? signInPathFor(portal) : signInPathForRoute(pathname);
    if (isSignInPath(pathname)) return route;
    return `${route}?next=${encodeURIComponent(pathname + search)}`;
}

export function endSession({ reason }: { reason: "expired" }): void {
    if (endedAt !== null && endedAt === sessionGeneration()) return;

    const portal = deps?.getPortal?.() ?? null;
    clearSession();
    endedAt = sessionGeneration();

    deps?.queryClient.clear();
    deps?.dispatch(logout());
    if (reason === "expired") notify.info(MESSAGES.SESSION_ENDED);
    deps?.replace(signInHref(portal));
}
