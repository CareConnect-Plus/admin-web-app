"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AppHeader } from "@/features/shell/components/AppHeader";
import { PageFade } from "@/features/shell/components/PageFade";
import { SectionTabs } from "@/features/shell/components/SectionTabs";
import { Sidebar } from "@/features/shell/components/Sidebar";
import { useShellNav } from "@/features/shell/hooks/useShellNav";
import { startActivityTracking } from "@/lib/activity";

/** Matches Tailwind's `lg`, where the sidebar stops being a drawer. */
const DESKTOP_QUERY = "(min-width: 1024px)";

/**
 * The frame every protected page lives in (spec 0004): sidebar, header, and
 * the main column with section tabs above the page. Rendered by
 * `app/(admin)/layout.tsx` inside `AdminGuard`, so it only shows once the
 * guard allows. Below 1024px the sidebar becomes a drawer.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const { visibleNav, accountNav, activeHref, activeEntry } = useShellNav();
    const [drawerOpen, setDrawerOpen] = React.useState(false);
    /*
     * Links the header's hamburger to the drawer without the drawer's dialog
     * root wrapping the page. When it wrapped the page, Base UI treated every
     * page dialog (and the notifications panel) as nested in the drawer and
     * skipped their dark backdrop.
     */
    const [navDrawer] = React.useState(() => DialogPrimitive.createHandle());

    // The drawer closes after any navigation (AC-16).
    const [lastPathname, setLastPathname] = React.useState(pathname);
    if (pathname !== lastPathname) {
        setLastPathname(pathname);
        setDrawerOpen(false);
    }

    // And when the window grows past the breakpoint, where it is hidden.
    React.useEffect(() => {
        const query = window.matchMedia(DESKTOP_QUERY);
        const onChange = () => {
            if (query.matches) setDrawerOpen(false);
        };
        query.addEventListener("change", onChange);
        return () => query.removeEventListener("change", onChange);
    }, []);

    // Every portal tab reports clicks and keys (spec 0017 AC-15).
    React.useEffect(() => startActivityTracking(), []);

    return (
        <>
            <div className="bg-muted flex min-h-dvh flex-1">
                <a
                    href="#main-content"
                    className="focus-ring bg-background text-foreground sr-only z-50 rounded-md px-4 py-2 text-sm font-semibold shadow-lg focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
                >
                    Skip to main content
                </a>
                <div className="sticky top-0 hidden h-dvh shrink-0 lg:block">
                    <Sidebar
                        visibleNav={visibleNav}
                        accountNav={accountNav}
                        activeHref={activeHref}
                    />
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                    <AppHeader
                        activeEntry={activeEntry}
                        accountNav={accountNav}
                        navDrawer={navDrawer}
                    />
                    <main
                        id="main-content"
                        tabIndex={-1}
                        className="flex-1 px-8 pt-8 pb-12 outline-none"
                    >
                        <SectionTabs
                            activeEntry={activeEntry}
                            activeHref={activeHref}
                        />
                        <PageFade>{children}</PageFade>
                    </main>
                </div>
            </div>
            {/* Wraps only the drawer: the page stays outside, so page dialogs are not nested in it. */}
            <DialogPrimitive.Root
                handle={navDrawer}
                open={drawerOpen}
                onOpenChange={setDrawerOpen}
            >
                <DialogPrimitive.Portal>
                    <DialogPrimitive.Backdrop className="bg-overlay/70 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 duration-150 lg:hidden" />
                    <DialogPrimitive.Popup className="data-open:animate-in data-open:slide-in-from-left data-closed:animate-out data-closed:slide-out-to-left fixed inset-y-0 left-0 z-50 flex max-w-[85vw] shadow-xl duration-200 outline-none lg:hidden">
                        <DialogPrimitive.Title className="sr-only">
                            Navigation
                        </DialogPrimitive.Title>
                        <Sidebar
                            visibleNav={visibleNav}
                            accountNav={accountNav}
                            activeHref={activeHref}
                            onNavigate={() => setDrawerOpen(false)}
                            inDrawer
                        />
                        <DialogPrimitive.Close
                            render={
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Close navigation"
                                    className="absolute top-5 right-3"
                                />
                            }
                        >
                            <XIcon aria-hidden="true" />
                        </DialogPrimitive.Close>
                    </DialogPrimitive.Popup>
                </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
        </>
    );
}
