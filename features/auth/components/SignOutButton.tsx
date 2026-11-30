"use client";

import { useRouter } from "next/navigation";
import { LogOutIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
    logout,
    selectIsAuthenticated,
} from "@/features/auth/reducer/authSlice";
import { useAppDispatch, useAppSelector } from "@/redux/hook";

/**
 * Ends the session and returns to sign in. Shows only while signed in.
 * Feature 6 moves it into the app shell header.
 */
export function SignOutButton() {
    const dispatch = useAppDispatch();
    const router = useRouter();
    const isAuthenticated = useAppSelector(selectIsAuthenticated);

    if (!isAuthenticated) return null;

    return (
        <Button
            variant="secondary"
            onClick={() => {
                dispatch(logout());
                router.replace("/sign-in");
            }}
        >
            <LogOutIcon aria-hidden="true" data-icon="inline-start" />
            Sign out
        </Button>
    );
}
