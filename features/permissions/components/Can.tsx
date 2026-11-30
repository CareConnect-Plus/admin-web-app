"use client";

import * as React from "react";

import { useCan } from "@/features/permissions/hooks/useCan";
import type { PermissionCheck } from "@/features/permissions/types";

type CanProps = {
    permission: PermissionCheck;
    /** Shown instead when not allowed. Defaults to nothing. */
    fallback?: React.ReactNode;
    children: React.ReactNode;
};

/**
 * Renders `children` only when the signed in admin passes the check.
 * Permissions hide controls, they never disable them.
 */
export function Can({ permission, fallback = null, children }: CanProps) {
    return useCan(permission) ? children : fallback;
}
