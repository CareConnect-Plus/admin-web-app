import type { QueryClient } from "@tanstack/react-query";

import { logout } from "@/features/auth/reducer/authSlice";
import { MESSAGES } from "@/lib/api/errors";
import { clearSession, sessionGeneration } from "@/lib/api/session";
import { notify } from "@/lib/notify";

/*
 * Ends the session when a refresh fails (spec 0006 AC-6). It needs the router,
 * the query client and the store's dispatch, which `ApiProvider` registers on
 * mount. It runs once per ending, however many calls failed together.
 */

type SessionEndDeps = {
    replace: (href: string) => void;
    queryClient: QueryClient;
    dispatch: (action: ReturnType<typeof logout>) => unknown;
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

/** `/sign-in?next=<path and query>`, or plain `/sign-in` when already there. */
export function signInHref(): string {
    if (typeof window === "undefined") return "/sign-in";
    const { pathname, search } = window.location;
    if (pathname === "/sign-in") return "/sign-in";
    return `/sign-in?next=${encodeURIComponent(pathname + search)}`;
}

export function endSession({ reason }: { reason: "expired" }): void {
    if (endedAt !== null && endedAt === sessionGeneration()) return;

    clearSession();
    endedAt = sessionGeneration();

    deps?.queryClient.clear();
    deps?.dispatch(logout());
    if (reason === "expired") notify.info(MESSAGES.SESSION_ENDED);
    deps?.replace(signInHref());
}
