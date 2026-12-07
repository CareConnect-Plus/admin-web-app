"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { authApi } from "@/features/auth/api/authApi";
import { logout, selectPortal } from "@/features/auth/reducer/authSlice";
import { signInPathFor } from "@/features/permissions/routes";
import { clearSession } from "@/lib/api/session";
import { useAppDispatch, useAppSelector } from "@/redux/hook";

/**
 * Signs out (spec 0006 AC-8): tells the server (any failure is ignored),
 * clears the tokens and the query cache, then dispatches `logout` and goes to
 * the sign in route of the admin's portal (spec 0002 AC-16), read before
 * `logout` clears it. That last pair keeps spec 0003 AC-14's order: dispatch
 * first, then navigate, because the guard does not navigate on sign out.
 */
export function useSignOut() {
    const dispatch = useAppDispatch();
    const router = useRouter();
    const queryClient = useQueryClient();
    const portal = useAppSelector(selectPortal);

    return React.useCallback(async () => {
        const signInPath = signInPathFor(portal ?? "TENANT");
        await authApi.logout().catch(() => undefined);
        clearSession();
        queryClient.clear();
        dispatch(logout());
        router.replace(signInPath);
    }, [dispatch, router, queryClient, portal]);
}
