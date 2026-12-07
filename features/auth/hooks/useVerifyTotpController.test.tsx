import { configureStore } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer from "@/features/auth/reducer/authSlice";
import { stubAdminUser } from "@/features/auth/stubMe";

const { useRouter } = vi.hoisted(() => ({ useRouter: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter }));

import {
    CODE_WRONG_MESSAGE,
    useVerifyTotpController,
} from "./useVerifyTotpController";

// covers: spec 0005 AC-13 (the stub builds the admin through stubAdminUser); spec 0003 AC-4 (stub email to role table), AC-10 (the controller no longer navigates)

async function signInWith(email: string, code = "123456") {
    const store = configureStore({ reducer: { auth: authReducer } });
    const { result } = renderHook(() => useVerifyTotpController({ email }), {
        wrapper: ({ children }) => (
            <Provider store={store}>{children}</Provider>
        ),
    });
    await act(async () => {
        await result.current.formik.setFieldValue("code", code);
    });
    await act(async () => {
        await result.current.formik.submitForm();
    });
    return { store, result };
}

beforeEach(() => useRouter.mockClear());

describe("useVerifyTotpController stub sign in", () => {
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

    it("does not match inherited object keys as an email", async () => {
        const { store } = await signInWith("constructor");
        expect(store.getState().auth.user?.role.name).toBe("Tenant Admin");
    });

    it("stays signed out on a wrong code", async () => {
        const { store, result } = await signInWith(
            "kyc@careconnect.test",
            "111111",
        );
        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(result.current.serverError).toBe(CODE_WRONG_MESSAGE);
    });

    it("never touches the router (SignInScreen navigates)", async () => {
        await signInWith("kyc@careconnect.test");
        expect(useRouter).not.toHaveBeenCalled();
    });
});
