import { configureStore } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer from "@/features/auth/reducer/authSlice";
import type { AdminRole } from "@/features/auth/types";
import { DEFAULT_ROLE_PERMISSIONS } from "@/features/permissions/catalog";

const { useRouter } = vi.hoisted(() => ({ useRouter: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter }));

import {
    CODE_WRONG_MESSAGE,
    useVerifyTotpController,
} from "./useVerifyTotpController";

// covers: AC-4 (stub email to role table and the dispatched user), AC-10 (the controller no longer navigates)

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
    const table: [string, AdminRole, string][] = [
        ["clinical@careconnect.test", "CLINICAL_MANAGER", "Clinical Manager"],
        ["finance@careconnect.test", "FINANCE_MANAGER", "Finance Manager"],
        ["kyc@careconnect.test", "KYC_OFFICER", "KYC Officer"],
        [
            "supervisors@careconnect.test",
            "SUPERVISOR_MANAGER",
            "Supervisor Manager",
        ],
        ["support@careconnect.test", "SUPPORT_AGENT", "Support Agent"],
        ["readonly@careconnect.test", "READ_ONLY_VIEWER", "Read Only Viewer"],
        ["someone@careconnect.test", "SUPER_ADMIN", "Super Admin"],
    ];

    for (const [email, role, label] of table) {
        it(`signs ${email} in as ${label}`, async () => {
            const { store } = await signInWith(email);
            expect(store.getState().auth.isAuthenticated).toBe(true);
            expect(store.getState().auth.user).toEqual({
                id: `stub-${role.toLowerCase()}`,
                name: `Stub ${label}`,
                email,
                role,
                portal: "tenant",
                permissions: [...DEFAULT_ROLE_PERMISSIONS[role]],
            });
        });
    }

    it("signs platform@careconnect.test in as a Platform Super Admin", async () => {
        const { store } = await signInWith(" Platform@CareConnect.test ");
        expect(store.getState().auth.user).toEqual({
            id: "stub-platform-super_admin",
            name: "Stub Platform Super Admin",
            email: " Platform@CareConnect.test ",
            role: "SUPER_ADMIN",
            portal: "platform",
            permissions: [...DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN],
        });
    });

    it("ignores case and surrounding spaces when matching the email", async () => {
        const { store } = await signInWith("  KYC@CareConnect.TEST ");
        expect(store.getState().auth.user?.role).toBe("KYC_OFFICER");
    });

    it("keeps the email as typed on the user", async () => {
        const { store } = await signInWith("  KYC@CareConnect.TEST ");
        expect(store.getState().auth.user?.email).toBe(
            "  KYC@CareConnect.TEST ",
        );
    });

    it("does not match inherited object keys as an email", async () => {
        const { store } = await signInWith("constructor");
        expect(store.getState().auth.user?.role).toBe("SUPER_ADMIN");
    });

    it("gives the user a copy of the defaults, not the shared list", async () => {
        const { store } = await signInWith("kyc@careconnect.test");
        expect(store.getState().auth.user?.permissions).not.toBe(
            DEFAULT_ROLE_PERMISSIONS.KYC_OFFICER,
        );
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
