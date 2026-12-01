"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { logout } from "@/features/auth/reducer/authSlice";
import { useAppDispatch } from "@/redux/hook";

/**
 * Ends the session and goes to plain `/sign-in` (spec 0003 AC-14). Order
 * matters: dispatch first, then navigate, because the guard does not
 * navigate on sign out.
 */
export function useSignOut() {
    const dispatch = useAppDispatch();
    const router = useRouter();

    return React.useCallback(() => {
        dispatch(logout());
        router.replace("/sign-in");
    }, [dispatch, router]);
}
