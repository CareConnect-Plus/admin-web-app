"use client";

import Link from "next/link";
import { LogOutIcon } from "lucide-react";

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLinkItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSignOut } from "@/features/auth/hooks/useSignOut";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { UserAvatar } from "@/features/shell/components/UserAvatar";
import {
    ChevronUpDownIcon,
    SignOutSolidIcon,
    UserIcon,
} from "@/features/shell/icons";
import { useAppSelector } from "@/redux/hook";

/** The signed in admin's own profile (spec 0033). */
export const PROFILE_HREF = "/profile";

/** One 34px row, inset 6px, as in Figma. */
const PROFILE_ITEM =
    "text-sidebar-item focus-ring-inset flex min-h-8.5 cursor-pointer items-center gap-2 rounded-sm px-2.5 text-sm font-semibold select-none data-highlighted:bg-muted";

type AccountMenuProps = {
    /**
     * `card` is the platform sidebar's footer card (name and role; the tenant
     * sidebar has `OrganizationMenu`); `avatar` is the header avatar button. Each owns its own menu.
     */
    variant: "card" | "avatar";
};

/**
 * Who is signed in, and Sign out (spec 0004 AC-10, AC-11, AC-13). The
 * header's menu also links to the admin's profile, where the portal has one
 * (spec 0033).
 */
export function AccountMenu({ variant }: AccountMenuProps) {
    const user = useAppSelector(selectUser);
    const signOut = useSignOut();

    if (!user) return null;
    const roleLabel = user.role.name;
    const canOpenProfile =
        resolveRouteAccess(PROFILE_HREF, user.permissions, user.portal) ===
        "allow";

    return (
        <DropdownMenu>
            {variant === "card" ? (
                <DropdownMenuTrigger className="border-sidebar-border bg-background hover:bg-accent aria-expanded:bg-accent focus-ring flex w-full items-center gap-2 rounded-xl border p-3 text-left transition-colors">
                    <UserAvatar name={user.fullName} src={user.avatarUrl} />
                    <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-foreground truncate text-sm font-semibold">
                            {user.fullName}
                        </span>
                        <span className="text-muted-foreground truncate text-sm">
                            {roleLabel}
                        </span>
                    </span>
                    <ChevronUpDownIcon className="text-sidebar-icon-strong size-5 shrink-0" />
                </DropdownMenuTrigger>
            ) : (
                <DropdownMenuTrigger
                    aria-label={`Account menu for ${user.fullName}`}
                    className="focus-ring rounded-full"
                >
                    <UserAvatar
                        name={user.fullName}
                        src={user.avatarUrl}
                        dot="lg"
                    />
                </DropdownMenuTrigger>
            )}
            {variant === "avatar" ? (
                // Figma 4642:176810 (tenant) and 4642:154519 (platform).
                <DropdownMenuContent
                    align="end"
                    sideOffset={8}
                    className="w-auto min-w-69.75 rounded-md p-0 shadow-(--shadow-menu)"
                >
                    <div className="border-border flex items-center gap-2 border-b p-3">
                        <UserAvatar
                            name={user.fullName}
                            src={user.avatarUrl}
                            dot="lg"
                        />
                        <div className="flex min-w-0 flex-col leading-4.5">
                            <span className="text-foreground truncate font-semibold">
                                {user.fullName}
                            </span>
                            <span className="text-muted-foreground truncate">
                                {user.email.trim()}
                            </span>
                        </div>
                    </div>
                    <div className="flex flex-col gap-0.5 px-1.5 py-1.25">
                        {canOpenProfile && (
                            <DropdownMenuLinkItem
                                render={
                                    <Link href={PROFILE_HREF}>
                                        <UserIcon className="text-sidebar-icon size-4 shrink-0" />
                                        View profile
                                    </Link>
                                }
                                className={PROFILE_ITEM}
                            />
                        )}
                        <DropdownMenuItem
                            onClick={signOut}
                            className={PROFILE_ITEM}
                        >
                            <SignOutSolidIcon className="text-sidebar-icon" />
                            Sign out
                        </DropdownMenuItem>
                    </div>
                </DropdownMenuContent>
            ) : (
                <DropdownMenuContent side="top" align="start" sideOffset={8}>
                    <div className="flex items-center gap-3 px-2.5 py-2">
                        <UserAvatar name={user.fullName} src={user.avatarUrl} />
                        <div className="flex min-w-0 flex-col">
                            <span className="text-foreground truncate font-semibold">
                                {user.fullName}
                            </span>
                            <span className="text-muted-foreground truncate">
                                {roleLabel}
                            </span>
                            <span className="text-muted-foreground truncate">
                                {user.email.trim()}
                            </span>
                        </div>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={signOut}>
                        <LogOutIcon aria-hidden="true" />
                        Sign out
                    </DropdownMenuItem>
                </DropdownMenuContent>
            )}
        </DropdownMenu>
    );
}
