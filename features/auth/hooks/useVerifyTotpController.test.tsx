import { configureStore } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import authReducer from "@/features/auth/reducer/authSlice";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { getAccessToken, getRefreshToken } from "@/lib/api/session";
import { getTrustedDevice } from "@/lib/api/trustedDevices";
import { apiUrl } from "@/lib/api/url";
import { TestProviders } from "@/lib/test/TestProviders";
import { server } from "@/mocks/node";

const { useRouter } = vi.hoisted(() => ({ useRouter: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter }));

import type { CodeStepCall } from "./useResendCode";
import { CHALLENGE_INVALID_MESSAGE } from "./useResendCode";
import {
    ACCOUNT_UNAVAILABLE_MESSAGE,
    CODE_EXPIRED_MESSAGE,
    CODE_WRONG_FALLBACK_MESSAGE,
    TOO_MANY_CODES_MESSAGE,
    useVerifyTotpController,
    wrongCodeMessage,
} from "./useVerifyTotpController";

// covers: spec 0002 AC-11 (wrong and expired codes), AC-12 (errors that end
// the challenge), AC-10 and AC-15a (no overlap with a resend, stale answers
// dropped); spec 0006 AC-19 (mock verify rules and /auth/me from the token), AC-20 (the controller calls authApi.verify, then /auth/me, toAdminUser and login), AC-9 (a trusted device token is saved); spec 0003 AC-10 (the controller never navigates)

async function challengeFor(email: string, rememberDevice = false) {
    const result = await authApi.login({
        email,
        password: "Correct-Pass-123!",
        rememberDevice,
    });
    if (!result.challenge) throw new Error("expected a challenge");
    return result.challenge.challengeId;
}

async function signInWith(
    email: string,
    code = "123456",
    rememberDevice = false,
    {
        current = true,
        busy = null,
    }: { current?: boolean; busy?: CodeStepCall } = {},
) {
    const challengeId = await challengeFor(email, rememberDevice);
    const store = configureStore({ reducer: { auth: authReducer } });
    const onEnd = vi.fn();
    const inFlightRef = { current: busy };
    const { result } = renderHook(
        () =>
            useVerifyTotpController({
                email,
                challengeId,
                inFlightRef,
                isCurrent: id => current && id === challengeId,
                onEnd,
            }),
        {
            wrapper: ({ children }) => (
                <TestProviders store={store}>{children}</TestProviders>
            ),
        },
    );
    await act(async () => {
        await result.current.formik.setFieldValue("code", code);
    });
    await act(async () => {
        await result.current.formik.submitForm();
    });
    return { store, result, onEnd, inFlightRef };
}

beforeEach(() => useRouter.mockClear());

describe("useVerifyTotpController sign in through the mock", () => {
    const emails = [
        "platform@careconnect.test",
        "clinical@careconnect.test",
        "finance@careconnect.test",
        "kyc@careconnect.test",
        "supervisors@careconnect.test",
        "support@careconnect.test",
        "readonly@careconnect.test",
        "someone@careconnect.test",
    ];

    for (const email of emails) {
        it(`signs ${email} in as the stub admin for that email`, async () => {
            const { store } = await signInWith(email);
            expect(store.getState().auth.isAuthenticated).toBe(true);
            expect(store.getState().auth.user).toEqual(stubAdminUser(email));
        });
    }

    it("signs platform@careconnect.test in as the Platform Owner", async () => {
        const { store } = await signInWith(" Platform@CareConnect.test ");
        const user = store.getState().auth.user;
        expect(user?.portal).toBe("PLATFORM");
        expect(user?.role.name).toBe("Platform Owner");
        expect(user?.permissions).toContain("TENANT_MANAGEMENT.read");
    });

    it("ignores case and surrounding spaces when matching the email", async () => {
        const { store } = await signInWith("  KYC@CareConnect.TEST ");
        expect(store.getState().auth.user?.role.name).toBe("KYC Officer");
        expect(store.getState().auth.user?.email).toBe("kyc@careconnect.test");
    });

    it("stores the tokens: access in memory, refresh in sessionStorage", async () => {
        await signInWith("kyc@careconnect.test");
        expect(getAccessToken()).toMatch(/^mock\./);
        expect(getRefreshToken()).toMatch(/^mock\./);
        expect(window.sessionStorage.getItem("cc.session")).not.toContain(
            getAccessToken(),
        );
    });

    it("saves a trusted device token under the lowercased email", async () => {
        await signInWith("KYC@careconnect.test", "123456", true);
        expect(getTrustedDevice("kyc@careconnect.test")).toMatch(/^mock\./);
    });

    it("stays signed out on a wrong code", async () => {
        const { store, result } = await signInWith(
            "kyc@careconnect.test",
            "111111",
        );
        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(result.current.serverError).toBe(
            "That code is not correct. You have 4 attempts left.",
        );
        expect(result.current.formik.values.code).toBe("");
    });

    it("shows the expired message on an expired code", async () => {
        const { store, result } = await signInWith(
            "kyc@careconnect.test",
            "000000",
        );
        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(result.current.serverError).toBe(CODE_EXPIRED_MESSAGE);
    });

    it("shows the server's message for any other failure", async () => {
        server.use(
            http.post(apiUrl("/api/v1/admin/auth/mfa/verify"), () =>
                HttpResponse.json(
                    { error: "SOMETHING_ELSE", message: "Slow down." },
                    { status: 500 },
                ),
            ),
        );
        const { result } = await signInWith("kyc@careconnect.test");
        expect(result.current.serverError).toBe("Slow down.");
    });

    it("ends the challenge on CHALLENGE_INVALID, too many codes, or an unavailable account", async () => {
        const stale = await signInWith("kyc@careconnect.test", "222222");
        expect(stale.onEnd).toHaveBeenCalledWith(CHALLENGE_INVALID_MESSAGE);

        const lockout = await signInWith("kyc@careconnect.test", "333333");
        expect(lockout.onEnd).toHaveBeenCalledWith(TOO_MANY_CODES_MESSAGE);

        server.use(
            http.post(apiUrl("/api/v1/admin/auth/mfa/verify"), () =>
                HttpResponse.json(
                    { error: "ACCOUNT_UNAVAILABLE", message: "Gone." },
                    { status: 401 },
                ),
            ),
        );
        const gone = await signInWith("kyc@careconnect.test");
        expect(gone.onEnd).toHaveBeenCalledWith(ACCOUNT_UNAVAILABLE_MESSAGE);
        expect(gone.result.current.serverError).toBeNull();
    });

    it("drops an answer for a challenge that is no longer current", async () => {
        const { store, result, onEnd } = await signInWith(
            "kyc@careconnect.test",
            "123456",
            false,
            { current: false },
        );
        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(result.current.serverError).toBeNull();
        expect(onEnd).not.toHaveBeenCalled();
    });

    it("does not verify while a resend is running", async () => {
        const { store, inFlightRef } = await signInWith(
            "kyc@careconnect.test",
            "123456",
            false,
            { busy: "resend" },
        );
        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(inFlightRef.current).toBe("resend");
    });

    it("drops the tokens but keeps the trusted device when /auth/me fails after a correct code", async () => {
        server.use(
            http.get(apiUrl("/api/v1/admin/auth/me"), () =>
                HttpResponse.json(
                    { error: "SERVER_ERROR", message: "Profile is down." },
                    { status: 500 },
                ),
            ),
        );
        const { store, result } = await signInWith(
            "kyc@careconnect.test",
            "123456",
            true,
        );
        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(getAccessToken()).toBeNull();
        expect(getRefreshToken()).toBeNull();
        expect(getTrustedDevice("kyc@careconnect.test")).not.toBeNull();
        expect(result.current.serverError).toBe("Profile is down.");
    });

    it("never touches the router (SignInScreen navigates)", async () => {
        await signInWith("kyc@careconnect.test");
        expect(useRouter).not.toHaveBeenCalled();
    });
});

describe("wrongCodeMessage", () => {
    it("says how many attempts are left, singular at one", () => {
        expect(wrongCodeMessage(3)).toBe(
            "That code is not correct. You have 3 attempts left.",
        );
        expect(wrongCodeMessage(1)).toBe(
            "That code is not correct. You have 1 attempt left.",
        );
    });

    it("falls back when the count is missing", () => {
        expect(wrongCodeMessage(undefined)).toBe(CODE_WRONG_FALLBACK_MESSAGE);
    });
});
