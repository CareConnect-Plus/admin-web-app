"use client";

import { LogOutIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSignOut } from "@/features/auth/hooks/useSignOut";
import { selectIsAuthenticated } from "@/features/auth/reducer/authSlice";
import { useAppSelector } from "@/redux/hook";

/** Ends the session and returns to sign in. Shows only while signed in. */
export function SignOutButton() {
    const signOut = useSignOut();
    const isAuthenticated = useAppSelector(selectIsAuthenticated);

    if (!isAuthenticated) return null;

    return (
        <Button variant="secondary" onClick={signOut}>
            <LogOutIcon aria-hidden="true" data-icon="inline-start" />
            Sign out
        </Button>
    );
}
