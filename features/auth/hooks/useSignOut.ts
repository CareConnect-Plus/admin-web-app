"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { authApi } from "@/features/auth/api/authApi";
import { logout } from "@/features/auth/reducer/authSlice";
import { clearSession } from "@/lib/api/session";
import { useAppDispatch } from "@/redux/hook";

/**
 * Signs out (spec 0006 AC-8): tells the server (any failure is ignored),
 * clears the tokens and the query cache, then dispatches `logout` and goes to
 * plain `/sign-in`. That last pair keeps spec 0003 AC-14's order: dispatch
 * first, then navigate, because the guard does not navigate on sign out.
 */
export function useSignOut() {
    const dispatch = useAppDispatch();
    const router = useRouter();
    const queryClient = useQueryClient();

    return React.useCallback(async () => {
        await authApi.logout().catch(() => undefined);
        clearSession();
        queryClient.clear();
        dispatch(logout());
        router.replace("/sign-in");
    }, [dispatch, router, queryClient]);
}
