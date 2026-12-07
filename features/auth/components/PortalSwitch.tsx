import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { signInPathFor } from "@/features/permissions/routes";
import type { Portal } from "@/lib/api/types";
import { cn } from "@/lib/utils";

type PortalSwitchProps = {
    /** The portal of the sign in route this renders on. */
    portal: Portal;
    /** The current URL's `next`, passed through as is. */
    next: string | null;
};

const SWITCH: Record<Portal, { lead: string; link: string; to: Portal }> = {
    TENANT: {
        lead: "Platform admin?",
        link: "Sign in to the platform console",
        to: "PLATFORM",
    },
    PLATFORM: {
        lead: "Organisation admin?",
        link: "Sign in to your organisation",
        to: "TENANT",
    },
};

/** The other portal's sign in route, keeping a non empty `next` (encoded once). */
export function portalSwitchHref(portal: Portal, next: string | null): string {
    const path = signInPathFor(SWITCH[portal].to);
    if (!next) return path;
    return `${path}?${new URLSearchParams({ next })}`;
}

/**
 * The line under the credentials form that links to the other portal's sign
 * in (spec 0002 AC-1a). Only `next` carries across; the other route mounts a
 * fresh `SignInScreen`, so nothing typed here follows.
 */
export function PortalSwitch({ portal, next }: PortalSwitchProps) {
    const copy = SWITCH[portal];
    return (
        <p className="text-muted-foreground text-center text-sm">
            {copy.lead}{" "}
            <Link
                href={portalSwitchHref(portal, next)}
                className={cn(buttonVariants({ variant: "link" }), "underline")}
            >
                {copy.link}
            </Link>
        </p>
    );
}
