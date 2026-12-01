import { configureStore } from "@reduxjs/toolkit";
import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SignOutButton } from "@/features/auth/components/SignOutButton";
import authReducer, {
    login,
    selectPermissions,
    selectPortal,
} from "@/features/auth/reducer/authSlice";
import { DEFAULT_ROLE_PERMISSIONS } from "@/features/permissions/catalog";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace: router.replace }),
}));

import { useSignOut } from "./useSignOut";

// covers: spec 0004 AC-11 (Sign out goes through useSignOut, shared with
// SignOutButton); spec 0003 AC-14 (logout first, then plain /sign-in)

function signedInStore() {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(
        login({
            id: "stub-kyc_officer",
            name: "Stub KYC Officer",
            email: "kyc@careconnect.test",
            role: "KYC_OFFICER",
            portal: "tenant",
            permissions: [...DEFAULT_ROLE_PERMISSIONS.KYC_OFFICER],
        }),
    );
    return store;
}

beforeEach(() => {
    router.replace.mockReset();
});

describe("useSignOut", () => {
    it("clears the session, then goes to plain /sign-in", () => {
        const store = signedInStore();
        const order: string[] = [];
        store.subscribe(() => order.push("logout"));
        router.replace.mockImplementation(() => order.push("navigate"));
        const { result } = renderHook(() => useSignOut(), {
            wrapper: ({ children }) => (
                <Provider store={store}>{children}</Provider>
            ),
        });

        act(() => result.current());

        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(store.getState().auth.user).toBeNull();
        expect(selectPermissions(store.getState())).toEqual([]);
        expect(selectPortal(store.getState())).toBeNull();
        expect(router.replace).toHaveBeenCalledWith("/sign-in");
        expect(order).toEqual(["logout", "navigate"]);
    });

    it("never adds a next parameter on purpose sign out", () => {
        const store = signedInStore();
        const { result } = renderHook(() => useSignOut(), {
            wrapper: ({ children }) => (
                <Provider store={store}>{children}</Provider>
            ),
        });

        act(() => result.current());

        expect(router.replace.mock.calls[0][0]).not.toContain("next=");
    });
});

describe("SignOutButton", () => {
    it("signs out through the same hook", async () => {
        const user = userEvent.setup();
        const store = signedInStore();
        render(
            <Provider store={store}>
                <SignOutButton />
            </Provider>,
        );

        await user.click(screen.getByRole("button", { name: "Sign out" }));

        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(router.replace).toHaveBeenCalledWith("/sign-in");
    });

    it("renders nothing when signed out", () => {
        const store = configureStore({ reducer: { auth: authReducer } });
        const { container } = render(
            <Provider store={store}>
                <SignOutButton />
            </Provider>,
        );
        expect(container).toBeEmptyDOMElement();
    });
});
