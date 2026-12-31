"use client";

import { usePathname } from "next/navigation";

import {
    selectPermissions,
    selectPortal,
} from "@/features/auth/reducer/authSlice";
import {
    buildAccountNav,
    buildVisibleNav,
    findActiveEntry,
    findActiveHref,
    type VisibleAccountNav,
    type VisibleNavEntry,
} from "@/features/shell/nav";
import { useAppSelector } from "@/redux/hook";

export type ShellNav = {
    visibleNav: VisibleNavEntry[];
    /** Settings pages behind the account card (tenant portal), or null. */
    accountNav: VisibleAccountNav | null;
    activeHref: string | null;
    activeEntry: VisibleNavEntry | null;
};

const EMPTY: ShellNav = {
    visibleNav: [],
    accountNav: null,
    activeHref: null,
    activeEntry: null,
};

/**
 * The signed in admin's sidebar and where they are in it. Empty when signed
 * out (the shell never renders then, because the guard renders nothing).
 */
export function useShellNav(): ShellNav {
    const pathname = usePathname();
    const portal = useAppSelector(selectPortal);
    const permissions = useAppSelector(selectPermissions);

    if (!portal) return EMPTY;
    const visibleNav = buildVisibleNav(portal, permissions);
    const accountNav = buildAccountNav(portal, permissions);
    const entries = accountNav ? [...visibleNav, accountNav] : visibleNav;
    const activeHref = findActiveHref(pathname, entries);
    return {
        visibleNav,
        accountNav,
        activeHref,
        activeEntry: findActiveEntry(activeHref, entries),
    };
}
