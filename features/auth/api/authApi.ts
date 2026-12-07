import type {
    AuthResult,
    Challenge,
    LoginInput,
    Me,
    RefreshInput,
    ResendInput,
    Tokens,
    VerifyInput,
} from "@/features/auth/types";
import { apiClient } from "@/lib/api/client";
import { ApiClientError } from "@/lib/api/errors";
import {
    forgetTrustedDevice,
    getTrustedDevice,
} from "@/lib/api/trustedDevices";

/*
 * The auth calls (spec 0006 API surface). Their paths are the same for both
 * portals, so they never use `adminPath`. Every public call sets `skipAuth`:
 * no bearer token, and a 401 is a normal error, never a refresh.
 */

const AUTH = "/api/v1/admin/auth";

export const authApi = {
    /** Sends the stored trusted device token for this email, and drops it on a 401. */
    async login(input: LoginInput, signal?: AbortSignal): Promise<AuthResult> {
        const trustedDeviceToken =
            input.trustedDeviceToken ?? getTrustedDevice(input.email);
        try {
            const { data } = await apiClient.post<AuthResult>(
                `${AUTH}/login`,
                trustedDeviceToken ? { ...input, trustedDeviceToken } : input,
                { signal, skipAuth: true },
            );
            return data;
        } catch (error) {
            if (error instanceof ApiClientError && error.status === 401) {
                forgetTrustedDevice(input.email);
            }
            throw error;
        }
    },

    async verify(
        input: VerifyInput,
        signal?: AbortSignal,
    ): Promise<AuthResult> {
        const { data } = await apiClient.post<AuthResult>(
            `${AUTH}/mfa/verify`,
            input,
            { signal, skipAuth: true },
        );
        return data;
    },

    async resend(input: ResendInput, signal?: AbortSignal): Promise<Challenge> {
        const { data } = await apiClient.post<Challenge>(
            `${AUTH}/mfa/resend`,
            input,
            { signal, skipAuth: true },
        );
        return data;
    },

    async refresh(input: RefreshInput, signal?: AbortSignal): Promise<Tokens> {
        const { data } = await apiClient.post<Tokens>(
            `${AUTH}/refresh`,
            input,
            { signal, skipAuth: true },
        );
        return data;
    },

    /** Bearer call; a 401 here never starts a refresh. */
    async logout(signal?: AbortSignal): Promise<void> {
        await apiClient.post(`${AUTH}/logout`, undefined, {
            signal,
            skipRefresh: true,
        });
    },

    /**
     * The signed in admin. `skipRefresh` is for the reload restore, which
     * handles a 401 itself (spec 0006 AC-7).
     */
    async me(
        signal?: AbortSignal,
        options: { skipRefresh?: boolean } = {},
    ): Promise<Me> {
        const { data } = await apiClient.get<Me>(`${AUTH}/me`, {
            signal,
            skipRefresh: options.skipRefresh,
        });
        return data;
    },
};
