"use client";

import { selectPortal } from "@/features/auth/reducer/authSlice";
import type { Portal } from "@/lib/api/types";
import { useAppSelector } from "@/redux/hook";

/**
 * The signed in admin's portal, for the sessions query keys. The admin
 * layout renders these screens only for a signed in admin, so it is set.
 */
export function useSessionsPortal(): Portal {
    const portal = useAppSelector(selectPortal);
    if (!portal) {
        throw new Error("The sessions screens need a signed in admin.");
    }
    return portal;
}
