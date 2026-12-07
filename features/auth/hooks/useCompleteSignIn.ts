"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";

import { authQueries } from "@/features/auth/api/authQueries";
import { login } from "@/features/auth/reducer/authSlice";
import { toAdminUser } from "@/features/auth/toAdminUser";
import type { Tokens } from "@/features/auth/types";
import { setSession } from "@/lib/api/session";
import { saveTrustedDevice } from "@/lib/api/trustedDevices";
import { useAppDispatch } from "@/redux/hook";

/**
 * Finishes sign in once the server returns tokens (spec 0006 AC-9, AC-20):
 * stores them, saves a trusted device token under the email from the
 * credentials step, fetches `/auth/me`, and dispatches `login`. It does not
 * navigate: `SignInScreen` sees the new session and does.
 */
export function useCompleteSignIn() {
    const queryClient = useQueryClient();
    const dispatch = useAppDispatch();

    return React.useCallback(
        async (email: string, tokens: Tokens) => {
            setSession(tokens);
            if (tokens.trustedDeviceToken && tokens.trustedDeviceExpiresAt) {
                saveTrustedDevice(
                    email,
                    tokens.trustedDeviceToken,
                    tokens.trustedDeviceExpiresAt,
                );
            }
            const me = await queryClient.fetchQuery(authQueries.me());
            dispatch(login(toAdminUser(me)));
        },
        [queryClient, dispatch],
    );
}
