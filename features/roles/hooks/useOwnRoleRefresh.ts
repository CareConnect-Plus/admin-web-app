"use client";

import { useQueryClient } from "@tanstack/react-query";

import { authQueries } from "@/features/auth/api/authQueries";
import { login, selectUser } from "@/features/auth/reducer/authSlice";
import { toAdminUser } from "@/features/auth/toAdminUser";
import { notify } from "@/lib/notify";
import { useAppDispatch, useAppSelector } from "@/redux/hook";

export const REFRESH_FAILED_MESSAGE =
    "Saved, but your permissions could not be refreshed. Reload the page.";

/**
 * Your own role, and a refresh for after you change it (spec 0007 AC-17).
 * `refreshIfOwn` awaits a fresh `/auth/me` and stores it through `login`, so
 * permissions, role and `canManageAccess` update together and the nav and
 * route guard follow at once. It never throws: a failed refresh toasts and
 * lets the caller navigate on.
 */
export function useOwnRoleRefresh() {
    const queryClient = useQueryClient();
    const dispatch = useAppDispatch();
    const user = useAppSelector(selectUser);

    const isOwnRole = (roleId: string) => user?.role.id === roleId;

    const refreshIfOwn = async (roleId: string) => {
        if (!isOwnRole(roleId)) return;
        try {
            const me = await queryClient.fetchQuery({
                ...authQueries.me(),
                staleTime: 0,
            });
            dispatch(login(toAdminUser(me)));
        } catch {
            // The save itself worked, so a warning, not an error.
            notify.warning(REFRESH_FAILED_MESSAGE);
        }
    };

    return { isOwnRole, refreshIfOwn };
}
