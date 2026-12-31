"use client";

import * as React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/patterns/brand-logo";
import { selectPortal } from "@/features/auth/reducer/authSlice";
import { AccountMenu } from "@/features/shell/components/AccountMenu";
import { OrganizationMenu } from "@/features/shell/components/OrganizationMenu";
import { ChevronUpIcon } from "@/features/shell/icons";
import type { VisibleAccountNav, VisibleNavEntry } from "@/features/shell/nav";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/redux/hook";

type SidebarProps = {
    visibleNav: readonly VisibleNavEntry[];
    /** Settings pages for the tenant's organisation menu. */
    accountNav: VisibleAccountNav | null;
    activeHref: string | null;
    /** Called when any nav link is followed (the drawer closes on it). */
    onNavigate?: () => void;
    /** The drawer opens the organisation menu above its card, not beside it. */
    inDrawer?: boolean;
};

/**
 * One sidebar row, as in Figma: 8px vertical padding and a 21px line height
 * give a 37px row (the active fill and bar match it); the `li` adds 2px above
 * and below. The active row gets the tint, bold text and the brand bar.
 */
const itemClass = (active: boolean, indented = false) =>
    cn(
        "focus-ring-inset relative flex w-full items-center gap-2 py-2 pr-6 text-left text-base leading-[21px] transition-colors",
        // Less right padding, so "Regulatory & Compliance" fits as in the Figma.
        indented ? "pr-2 pl-[52px]" : "pl-6",
        active
            ? "bg-sidebar-accent text-sidebar-accent-foreground after:bg-brand-accent font-semibold after:absolute after:inset-y-0 after:right-0 after:w-[5px]"
            : "text-sidebar-item hover:bg-accent font-medium",
    );

/** Nav icons are the Figma grey in every state; the label carries the meaning. */
const ICON_CLASS = "text-sidebar-icon size-5 shrink-0";

/**
 * The sidebar from the Figma frames (spec 0004 AC-8 to AC-10): logo, the
 * visible nav, and the account card. On the tenant portal the card is the
 * organisation and opens the settings menu (Figma `4642:173210`). Used fixed at 1024px and up, and inside
 * the drawer below that.
 */
export function Sidebar({
    visibleNav,
    accountNav,
    activeHref,
    onNavigate,
    inDrawer = false,
}: SidebarProps) {
    const isTenant = useAppSelector(selectPortal) === "TENANT";

    return (
        <div className="bg-sidebar border-sidebar-border flex h-full w-[260px] flex-col border-r">
            <div className="flex shrink-0 px-5 pt-6">
                <Link
                    href="/"
                    onClick={onNavigate}
                    className="focus-ring flex rounded-sm"
                >
                    <BrandLogo />
                </Link>
            </div>
            <nav
                aria-label="Main"
                className="mt-8 min-h-0 flex-1 overflow-y-auto pb-4"
            >
                <ul className="flex flex-col gap-2">
                    {visibleNav.map(entry => (
                        <li key={entry.label} className="py-0.5">
                            {entry.kind === "group" ? (
                                <NavGroup
                                    entry={entry}
                                    activeHref={activeHref}
                                    onNavigate={onNavigate}
                                />
                            ) : (
                                <NavLink
                                    entry={entry}
                                    active={isEntryActive(entry, activeHref)}
                                    onNavigate={onNavigate}
                                />
                            )}
                        </li>
                    ))}
                </ul>
            </nav>
            <div
                className={cn("shrink-0 pt-4 pb-6", isTenant ? "px-3" : "px-2")}
            >
                {isTenant ? (
                    <OrganizationMenu
                        accountNav={accountNav}
                        activeHref={activeHref}
                        onNavigate={onNavigate}
                        side={inDrawer ? "top" : "right"}
                    />
                ) : (
                    <AccountMenu variant="card" />
                )}
            </div>
        </div>
    );
}

function isEntryActive(entry: VisibleNavEntry, activeHref: string | null) {
    if (activeHref === null) return false;
    return entry.kind === "link"
        ? entry.href === activeHref
        : entry.children.some(child => child.href === activeHref);
}

function NavLink({
    entry,
    active,
    onNavigate,
}: {
    entry: VisibleNavEntry;
    active: boolean;
    onNavigate?: () => void;
}) {
    const Icon = entry.icon;
    return (
        <Link
            href={entry.href}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            className={itemClass(active)}
        >
            <Icon className={ICON_CLASS} />
            <span className="truncate">{entry.label}</span>
        </Link>
    );
}

function NavGroup({
    entry,
    activeHref,
    onNavigate,
}: {
    entry: Exclude<VisibleNavEntry, { kind: "link" }>;
    activeHref: string | null;
    onNavigate?: () => void;
}) {
    const menuId = React.useId();
    const holdsActive = isEntryActive(entry, activeHref);
    const [open, setOpen] = React.useState(holdsActive);

    // Opens itself when the admin lands on one of its pages (AC-9).
    const [lastHoldsActive, setLastHoldsActive] = React.useState(holdsActive);
    if (holdsActive !== lastHoldsActive) {
        setLastHoldsActive(holdsActive);
        if (holdsActive) setOpen(true);
    }

    const Icon = entry.icon;

    return (
        <>
            <button
                type="button"
                aria-expanded={open}
                aria-controls={menuId}
                onClick={() => setOpen(value => !value)}
                className={itemClass(false)}
            >
                <Icon className={ICON_CLASS} />
                <span className="flex-1 truncate">{entry.label}</span>
                <ChevronUpIcon
                    className={cn(
                        "text-foreground size-4 shrink-0 transition-transform motion-reduce:transition-none",
                        !open && "rotate-180",
                    )}
                />
            </button>
            <ul id={menuId} hidden={!open} className="flex flex-col pb-1">
                {entry.children.map(child => {
                    const active = child.href === activeHref;
                    return (
                        <li key={child.href} className="py-0.5">
                            <Link
                                href={child.href}
                                aria-current={active ? "page" : undefined}
                                onClick={onNavigate}
                                className={itemClass(active, true)}
                            >
                                <span className="truncate">{child.label}</span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </>
    );
}
