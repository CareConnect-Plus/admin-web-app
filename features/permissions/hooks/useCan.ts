"use client";

import {
    selectIsAuthenticated,
    selectPermissions,
} from "@/features/auth/reducer/authSlice";
import { can } from "@/features/permissions/can";
import type { PermissionCheck } from "@/features/permissions/types";
import { useAppSelector } from "@/redux/hook";

/** `can()` for the signed in admin. Always false when signed out. */
export function useCan(check: PermissionCheck): boolean {
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const permissions = useAppSelector(selectPermissions);
    return isAuthenticated && can(permissions, check);
}
