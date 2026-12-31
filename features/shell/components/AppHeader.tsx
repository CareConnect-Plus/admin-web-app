"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { usePathname } from "next/navigation";
import { MenuIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { NotificationsPanel } from "@/features/notifications/components/NotificationsPanel";
import {
    AccountMenu,
    PROFILE_HREF,
} from "@/features/shell/components/AccountMenu";
import {
    HeaderSearch,
    SupportButton,
    isSupportPath,
} from "@/features/shell/components/HeaderTools";
import { HeadsetIcon, UserIcon } from "@/features/shell/icons";
import type { VisibleAccountNav, VisibleNavEntry } from "@/features/shell/nav";

type AppHeaderProps = {
    /** The active top level entry; its icon and label show on the left. */
    activeEntry: VisibleNavEntry | null;
    /** The settings pages; one with a `headerLabel` is named instead of its group. */
    accountNav?: VisibleAccountNav | null;
    /** Opens the navigation drawer (AppShell owns it). */
    navDrawer?: DialogPrimitive.Handle<unknown>;
};

/**
 * The top bar (spec 0004 AC-12, AC-13): where you are, search, the
 * notification and support tools, and the account avatar. The hamburger
 * shows below 1024px and opens the drawer (it is the drawer's trigger, so
 * focus returns to it on close).
 */
export function AppHeader({
    activeEntry,
    accountNav,
    navDrawer,
}: AppHeaderProps) {
    const pathname = usePathname();
    // Exact match, so pages under /settings do not take the profile's name.
    const page = accountNav?.children.find(child => child.href === pathname);
    // Support and Profile have no sidebar entry, so the header names them
    // (specs 0016 and 0033).
    const location = page?.headerLabel
        ? { label: page.headerLabel, icon: page.icon }
        : (activeEntry ??
          (isSupportPath(pathname)
              ? { label: "Support", icon: HeadsetIcon }
              : pathname === PROFILE_HREF
                ? { label: "Profile", icon: UserIcon }
                : null));
    const LocationIcon = location?.icon;

    return (
        <header className="bg-background border-border sticky top-0 z-30 flex items-center justify-between gap-4 border-b py-3 pr-7 pl-6">
            <div className="flex min-w-0 items-center gap-2">
                <DialogPrimitive.Trigger
                    handle={navDrawer}
                    render={
                        <Button
                            variant="ghost"
                            size="icon-md"
                            aria-label="Open navigation"
                            className="-ml-2 lg:hidden"
                        />
                    }
                >
                    <MenuIcon aria-hidden="true" className="size-5" />
                </DialogPrimitive.Trigger>
                {location && LocationIcon && (
                    <p className="text-subtle-foreground flex min-w-0 items-center gap-2 text-base font-medium">
                        <LocationIcon
                            aria-hidden="true"
                            className="size-5 shrink-0"
                        />
                        <span className="truncate">{location.label}</span>
                    </p>
                )}
            </div>
            <div className="flex min-w-0 flex-1 items-center justify-end gap-10">
                <HeaderSearch />
                <div className="flex shrink-0 items-center gap-3">
                    <div className="flex items-center gap-0.5">
                        <NotificationsPanel />
                        <SupportButton />
                    </div>
                    <AccountMenu variant="avatar" />
                </div>
            </div>
        </header>
    );
}
