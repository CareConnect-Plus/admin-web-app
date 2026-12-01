"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import {
    selectPermissions,
    selectPortal,
} from "@/features/auth/reducer/authSlice";
import {
    buildVisibleNav,
    findActiveEntry,
    findActiveHref,
    type VisibleNavEntry,
} from "@/features/shell/nav";
import { useAppSelector } from "@/redux/hook";

export type ShellNav = {
    visibleNav: VisibleNavEntry[];
    activeHref: string | null;
    activeEntry: VisibleNavEntry | null;
};

const EMPTY: ShellNav = { visibleNav: [], activeHref: null, activeEntry: null };

/**
 * The signed in admin's sidebar and where they are in it. Empty when signed
 * out (the shell never renders then, because the guard renders nothing).
 */
export function useShellNav(): ShellNav {
    const pathname = usePathname();
    const portal = useAppSelector(selectPortal);
    const permissions = useAppSelector(selectPermissions);

    const visibleNav = React.useMemo(
        () => (portal ? buildVisibleNav(portal, permissions) : []),
        [portal, permissions],
    );

    return React.useMemo(() => {
        if (!portal) return EMPTY;
        const activeHref = findActiveHref(pathname, visibleNav);
        return {
            visibleNav,
            activeHref,
            activeEntry: findActiveEntry(activeHref, visibleNav),
        };
    }, [portal, pathname, visibleNav]);
}
