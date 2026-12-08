"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

/** An in app link a plain left click would follow, or null. */
function internalLink(event: MouseEvent): HTMLAnchorElement | null {
    if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
    ) {
        return null;
    }
    const anchor = (event.target as Element | null)?.closest?.("a[href]");
    if (!(anchor instanceof HTMLAnchorElement)) return null;
    if (anchor.target && anchor.target !== "_self") return null;
    if (anchor.hasAttribute("download")) return null;
    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin) return null;
    return anchor;
}

/**
 * Asks before unsaved changes are lost (spec 0007 AC-10). While `dirty`:
 * - reload and close tab show the browser's own prompt;
 * - clicking any in app link (breadcrumb, sidebar) opens the discard dialog
 *   instead of navigating;
 * - `leave(href)` (the Cancel button) does the same.
 * With no changes, `leave` and links go straight through.
 */
export function useDiscardGuard(dirty: boolean) {
    const router = useRouter();
    const [pendingHref, setPendingHref] = React.useState<string | null>(null);

    React.useEffect(() => {
        if (!dirty) return;

        const onBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
        };
        // Capture phase on the document runs before React's own listeners,
        // so a Next `Link` never starts its navigation.
        const onClick = (event: MouseEvent) => {
            const anchor = internalLink(event);
            if (!anchor) return;
            event.preventDefault();
            event.stopPropagation();
            const url = new URL(anchor.href);
            setPendingHref(url.pathname + url.search + url.hash);
        };

        window.addEventListener("beforeunload", onBeforeUnload);
        document.addEventListener("click", onClick, true);
        return () => {
            window.removeEventListener("beforeunload", onBeforeUnload);
            document.removeEventListener("click", onClick, true);
        };
    }, [dirty]);

    const leave = (href: string) => {
        if (dirty) setPendingHref(href);
        else router.push(href);
    };

    return {
        leave,
        /** Props for the "Discard changes?" `ConfirmDialog`. */
        dialog: {
            open: pendingHref !== null,
            onOpenChange: (open: boolean) => {
                if (!open) setPendingHref(null);
            },
            onConfirm: async () => {
                if (pendingHref) router.push(pendingHref);
            },
        },
    };
}
