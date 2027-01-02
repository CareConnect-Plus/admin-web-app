"use client";

import Link from "next/link";

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLinkItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSignOut } from "@/features/auth/hooks/useSignOut";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { UserAvatar } from "@/features/shell/components/UserAvatar";
import { SettingsIcon, SignOutIcon } from "@/features/shell/icons";
import type { VisibleAccountNav } from "@/features/shell/nav";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/redux/hook";

type OrganizationMenuProps = {
    /** The settings pages this admin may open; null shows none. */
    accountNav: VisibleAccountNav | null;
    activeHref: string | null;
    /** Called when a settings page is followed (the drawer closes on it). */
    onNavigate?: () => void;
    /** `right` as in Figma; `top` in the drawer, where a phone has no room beside it. */
    side?: "right" | "top";
};

/** One 36px, edge to edge menu row, as in Figma. The current page gets the tint and bar. */
const itemClass = (active = false) =>
    cn(
        "focus-ring-inset flex w-full min-h-9 cursor-pointer items-center gap-2 rounded-none p-2 text-sm font-semibold select-none",
        "data-highlighted:bg-muted data-highlighted:text-sidebar-item",
        active
            ? "bg-sidebar-accent text-sidebar-item border-brand-accent data-highlighted:border-transparent border-r-2"
            : "text-sidebar-menu-item",
    );

/**
 * The tenant sidebar's footer (Figma `4642:173210`): the organisation card,
 * which opens the settings pages, who is signed in, and Sign out. It replaces
 * the Settings group in the tenant nav.
 */
export function OrganizationMenu({
    accountNav,
    activeHref,
    onNavigate,
    side = "right",
}: OrganizationMenuProps) {
    const user = useAppSelector(selectUser);
    const signOut = useSignOut();

    if (!user) return null;
    const email = user.email.trim();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger className="border-sidebar-border bg-background focus-ring group relative flex w-full items-center gap-2 rounded-xl border p-3 text-left">
                <span className="group-hover:bg-accent absolute -top-px right-[5px] flex size-10 items-center justify-center rounded-sm">
                    <SettingsIcon className="text-sidebar-icon-strong size-5" />
                </span>
                <UserAvatar name={user.organisationName} />
                <span className="relative flex min-w-0 flex-1 flex-col text-sm leading-[18px]">
                    {/* Room for the gear, which sits over the top right corner. */}
                    <span className="text-foreground truncate pr-7 font-semibold">
                        {user.organisationName}
                    </span>
                    <span className="text-sidebar-item truncate">{email}</span>
                </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                side={side}
                align={side === "right" ? "end" : "start"}
                sideOffset={8}
                className="bg-muted max-h-(--available-height) w-[280px] overflow-x-hidden overflow-y-auto p-0 shadow-(--shadow-menu)"
            >
                <div className="bg-background border-border shrink-0 rounded-t-xl rounded-b-2xl border">
                    {accountNav && (
                        <div className="border-border flex flex-col gap-0.5 border-b py-1.5">
                            {accountNav.children.map(child => {
                                const active = child.href === activeHref;
                                const Icon = child.icon;
                                return (
                                    <DropdownMenuLinkItem
                                        key={child.href}
                                        render={
                                            <Link href={child.href}>
                                                <Icon className="text-sidebar-icon size-5 shrink-0" />
                                                {child.label}
                                            </Link>
                                        }
                                        aria-current={
                                            active ? "page" : undefined
                                        }
                                        onClick={onNavigate}
                                        className={itemClass(active)}
                                    />
                                );
                            })}
                        </div>
                    )}
                    <div className="flex flex-col gap-0.5 py-1.5">
                        <p className="text-sidebar-menu-note px-3 pt-1.5 pb-1 text-xs leading-4 font-semibold">
                            Admin account
                        </p>
                        <div className="flex items-center gap-2 px-3.5 py-1.5">
                            <UserAvatar
                                name={user.fullName}
                                src={user.avatarUrl}
                            />
                            <div className="flex min-w-0 flex-col">
                                <span className="text-foreground truncate text-sm leading-[18px] font-semibold">
                                    {user.fullName}
                                </span>
                                <span className="text-sidebar-menu-note truncate text-xs leading-4">
                                    {email}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="shrink-0 pt-1 pb-1.5">
                    <DropdownMenuItem onClick={signOut} className={itemClass()}>
                        <SignOutIcon className="text-sidebar-icon-soft size-5" />
                        Sign out
                    </DropdownMenuItem>
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
