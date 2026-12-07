import { configureStore } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { authKeys } from "@/features/auth/api/authQueries";
import authReducer, { selectUser } from "@/features/auth/reducer/authSlice";
import type { Tokens } from "@/features/auth/types";
import { getAccessToken, getRefreshToken } from "@/lib/api/session";
import { getTrustedDevice } from "@/lib/api/trustedDevices";
import { createTestQueryClient, TestProviders } from "@/lib/test/TestProviders";
import { createMockToken } from "@/mocks/tokens";

import { useCompleteSignIn } from "./useCompleteSignIn";

// covers: spec 0006 AC-9 (save trusted device under the lowercased email),
// AC-20 (tokens stored, /auth/me fetched, admin signed in)

const EMAIL = "platform@careconnect.test";

async function tokensFor(email: string, device = false): Promise<Tokens> {
    const tokens = await authApi.refresh({
        refreshToken: createMockToken("refresh", email),
    });
    return device
        ? {
              ...tokens,
              trustedDeviceToken: createMockToken("device", email),
              trustedDeviceExpiresAt: "2099-01-01T00:00:00Z",
          }
        : tokens;
}

function setup() {
    const store = configureStore({ reducer: { auth: authReducer } });
    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useCompleteSignIn(), {
        wrapper: ({ children }) => (
            <TestProviders store={store} queryClient={queryClient}>
                {children}
            </TestProviders>
        ),
    });
    return { store, queryClient, complete: result.current };
}

describe("useCompleteSignIn", () => {
    it("stores the tokens, fetches /auth/me and signs the admin in", async () => {
        const { store, queryClient, complete } = setup();
        const tokens = await tokensFor(EMAIL);

        await act(() => complete(EMAIL, tokens));

        expect(getAccessToken()).toBe(tokens.accessToken);
        expect(getRefreshToken()).toBe(tokens.refreshToken);
        expect(selectUser(store.getState())?.email).toBe(EMAIL);
        expect(store.getState().auth.isAuthenticated).toBe(true);
        expect(queryClient.getQueryData(authKeys.me())).toMatchObject({
            email: EMAIL,
        });
    });

    it("signs in as the admin the token belongs to", async () => {
        const { store, complete } = setup();

        await act(async () =>
            complete(
                "kyc@careconnect.test",
                await tokensFor("kyc@careconnect.test"),
            ),
        );

        expect(selectUser(store.getState())?.portal).toBe("TENANT");
    });

    it("saves the trusted device token under the lowercased email", async () => {
        const { complete } = setup();
        const tokens = await tokensFor(EMAIL, true);

        await act(() => complete("Platform@CareConnect.TEST", tokens));

        expect(
            JSON.parse(
                window.localStorage.getItem("cc.trustedDevices") ?? "{}",
            ),
        ).toEqual({
            [EMAIL]: {
                token: tokens.trustedDeviceToken,
                expiresAt: "2099-01-01T00:00:00Z",
            },
        });
    });

    it("lets the next login for that email skip the code", async () => {
        const { complete } = setup();
        await act(async () => complete(EMAIL, await tokensFor(EMAIL, true)));

        const result = await authApi.login({
            email: EMAIL,
            password: "Valid-Pass-123!",
        });

        expect(result.status).toBe("AUTHENTICATED");
    });

    it("saves nothing when the server sent no trusted device token", async () => {
        const { complete } = setup();

        await act(async () => complete(EMAIL, await tokensFor(EMAIL)));

        expect(getTrustedDevice(EMAIL)).toBeNull();
        expect(window.localStorage.getItem("cc.trustedDevices")).toBeNull();
    });

    it("leaves the admin signed out when /auth/me fails", async () => {
        const { store, complete } = setup();
        const tokens = {
            ...(await tokensFor(EMAIL)),
            accessToken: "not-a-token",
            refreshToken: "also-not",
        };

        await act(async () => {
            await expect(complete(EMAIL, tokens)).rejects.toMatchObject({
                status: 401,
            });
        });

        expect(store.getState().auth.isAuthenticated).toBe(false);
    });
});
