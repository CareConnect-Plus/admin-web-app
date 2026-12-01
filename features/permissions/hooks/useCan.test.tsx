import { configureStore } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";

import authReducer, {
    login,
    logout,
    setPermissions,
} from "@/features/auth/reducer/authSlice";
import type { Permission, PermissionCheck } from "@/features/permissions/types";

import { useCan } from "./useCan";

// covers: AC-5 (useCan answers for the signed in admin, false when signed out), AC-15 (live updates)

function setup(check: PermissionCheck, permissions?: Permission[]) {
    const store = configureStore({ reducer: { auth: authReducer } });
    if (permissions) {
        store.dispatch(
            login({
                id: "stub-super_admin",
                name: "Stub Super Admin",
                email: "a@careconnect.test",
                role: "SUPER_ADMIN",
                portal: "tenant",
                permissions,
            }),
        );
    }
    const view = renderHook(() => useCan(check), {
        wrapper: ({ children }) => (
            <Provider store={store}>{children}</Provider>
        ),
    });
    return { ...view, store };
}

describe("useCan", () => {
    it("is true when the signed in admin holds the permission", () => {
        const { result } = setup("kyc.decide", ["kyc.decide"]);
        expect(result.current).toBe(true);
    });

    it("is false when the signed in admin lacks the permission", () => {
        const { result } = setup("kyc.decide", ["kyc.view"]);
        expect(result.current).toBe(false);
    });

    it("supports anyOf checks", () => {
        const { result } = setup({ anyOf: ["kyc.view", "users.view"] }, [
            "users.view",
        ]);
        expect(result.current).toBe(true);
    });

    it("is false when signed out", () => {
        const { result } = setup("kyc.view");
        expect(result.current).toBe(false);
    });

    it("updates at once when setPermissions changes the list", () => {
        const { result, store } = setup("kyc.decide", ["kyc.decide"]);

        act(() => {
            store.dispatch(setPermissions([]));
        });
        expect(result.current).toBe(false);

        act(() => {
            store.dispatch(setPermissions(["kyc.decide"]));
        });
        expect(result.current).toBe(true);
    });

    it("turns false on logout", () => {
        const { result, store } = setup("kyc.decide", ["kyc.decide"]);
        act(() => {
            store.dispatch(logout());
        });
        expect(result.current).toBe(false);
    });
});
