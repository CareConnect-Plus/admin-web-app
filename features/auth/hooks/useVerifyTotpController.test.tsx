import { configureStore } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import authReducer from "@/features/auth/reducer/authSlice";
import { stubAdminUser } from "@/features/auth/stubMe";
import { getAccessToken, getRefreshToken } from "@/lib/api/session";
import { getTrustedDevice } from "@/lib/api/trustedDevices";
import { apiUrl } from "@/lib/api/url";
import { TestProviders } from "@/lib/test/TestProviders";
import { server } from "@/mocks/node";

const { useRouter } = vi.hoisted(() => ({ useRouter: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter }));

import {
    CODE_EXPIRED_MESSAGE,
    CODE_WRONG_MESSAGE,
    useVerifyTotpController,
} from "./useVerifyTotpController";

// covers: spec 0006 AC-19 (mock verify rules and /auth/me from the token), AC-20 (the controller calls authApi.verify, then /auth/me, toAdminUser and login), AC-9 (a trusted device token is saved); spec 0003 AC-10 (the controller never navigates)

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
) {
    const challengeId = await challengeFor(email, rememberDevice);
    const store = configureStore({ reducer: { auth: authReducer } });
    const { result } = renderHook(
        () => useVerifyTotpController({ email, challengeId }),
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
    return { store, result };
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
        expect(result.current.serverError).toBe(CODE_WRONG_MESSAGE);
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
                    { error: "TOO_MANY_ATTEMPTS", message: "Slow down." },
                    { status: 429 },
                ),
            ),
        );
        const { result } = await signInWith("kyc@careconnect.test");
        expect(result.current.serverError).toBe("Slow down.");
    });

    it("never touches the router (SignInScreen navigates)", async () => {
        await signInWith("kyc@careconnect.test");
        expect(useRouter).not.toHaveBeenCalled();
    });
});
