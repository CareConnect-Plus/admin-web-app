"use client";

import { LogOutIcon } from "lucide-react";

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSignOut } from "@/features/auth/hooks/useSignOut";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { UserAvatar } from "@/features/shell/components/UserAvatar";
import { ChevronUpDownIcon } from "@/features/shell/icons";
import { useAppSelector } from "@/redux/hook";

type AccountMenuProps = {
    /**
     * `card` is the platform sidebar's footer card (name and role; the tenant
     * sidebar has `OrganizationMenu`); `avatar` is the header avatar button. Each owns its own menu.
     */
    variant: "card" | "avatar";
};

/** Who is signed in, and Sign out (spec 0004 AC-10, AC-11, AC-13). */
export function AccountMenu({ variant }: AccountMenuProps) {
    const user = useAppSelector(selectUser);
    const signOut = useSignOut();

    if (!user) return null;
    const roleLabel = user.role.name;

    return (
        <DropdownMenu>
            {variant === "card" ? (
                <DropdownMenuTrigger className="border-sidebar-border bg-background hover:bg-accent aria-expanded:bg-accent focus-ring flex w-full items-center gap-2 rounded-xl border p-3 text-left transition-colors">
                    <UserAvatar name={user.fullName} />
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
                    <UserAvatar name={user.fullName} dot="lg" />
                </DropdownMenuTrigger>
            )}
            <DropdownMenuContent
                side={variant === "card" ? "top" : "bottom"}
                align={variant === "card" ? "start" : "end"}
                sideOffset={8}
            >
                <div className="flex items-center gap-3 px-2.5 py-2">
                    <UserAvatar name={user.fullName} />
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
        </DropdownMenu>
    );
}
