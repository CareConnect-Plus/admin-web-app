"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeadsetIcon, SearchIcon } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    selectPermissions,
    selectPortal,
} from "@/features/auth/reducer/authSlice";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/redux/hook";

/** The header search box. Nothing to search yet (spec 0004 AC-13). */
export function HeaderSearch() {
    const id = React.useId();
    return (
        <form
            role="search"
            className="relative w-full max-w-[560px] min-w-0"
            onSubmit={event => {
                event.preventDefault();
                notify.info("Search is coming soon."); // STUB: until a search spec lands
            }}
        >
            <label htmlFor={id} className="sr-only">
                Search
            </label>
            <SearchIcon
                aria-hidden="true"
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2"
            />
            <Input
                id={id}
                type="search"
                placeholder="Search"
                autoComplete="off"
                className="h-9 pl-10"
            />
        </form>
    );
}

/** Support has no sidebar entry; the header headset opens it (spec 0016). */
export const SUPPORT_HREF = "/support";

/** True on any Support page, so the header can say where you are. */
export function isSupportPath(pathname: string) {
    return pathname === SUPPORT_HREF || pathname.startsWith(`${SUPPORT_HREF}/`);
}

/**
 * The header headset: a link to Support, tinted while you are in it, and
 * hidden from admins who cannot open it (spec 0016).
 */
export function SupportButton() {
    const pathname = usePathname();
    const portal = useAppSelector(selectPortal);
    const permissions = useAppSelector(selectPermissions);

    if (
        !portal ||
        resolveRouteAccess(SUPPORT_HREF, permissions, portal) !== "allow"
    ) {
        return null;
    }

    const active = isSupportPath(pathname);
    return (
        <Link
            href={SUPPORT_HREF}
            aria-label="Support"
            aria-current={active ? "page" : undefined}
            className={cn(
                buttonVariants({ variant: "ghost", size: "icon-md" }),
                active
                    ? "bg-brand-tint text-primary hover:bg-brand-tint"
                    : "text-subtle-foreground",
            )}
        >
            <HeadsetIcon aria-hidden="true" className="size-5" />
        </Link>
    );
}
