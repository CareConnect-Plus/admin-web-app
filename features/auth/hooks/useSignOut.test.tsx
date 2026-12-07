import { configureStore } from "@reduxjs/toolkit";
import {
    act,
    render,
    renderHook,
    screen,
    waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/lib/test/TestProviders";

import { SignOutButton } from "@/features/auth/components/SignOutButton";
import authReducer, {
    login,
    selectPermissions,
    selectPortal,
} from "@/features/auth/reducer/authSlice";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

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
            ...stubAdminUser("kyc@careconnect.test"),
            email: "kyc@careconnect.test",
            permissions: stubAdminUser("kyc@careconnect.test").permissions,
        }),
    );
    return store;
}

beforeEach(() => {
    router.replace.mockReset();
});

describe("useSignOut", () => {
    it("clears the session, then goes to plain /sign-in", async () => {
        const store = signedInStore();
        const order: string[] = [];
        store.subscribe(() => order.push("logout"));
        router.replace.mockImplementation(() => order.push("navigate"));
        const { result } = renderHook(() => useSignOut(), {
            wrapper: ({ children }) => (
                <TestProviders store={store}>{children}</TestProviders>
            ),
        });

        await act(async () => {
            await result.current();
        });

        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(store.getState().auth.user).toBeNull();
        expect(selectPermissions(store.getState())).toEqual([]);
        expect(selectPortal(store.getState())).toBeNull();
        expect(router.replace).toHaveBeenCalledWith("/sign-in");
        expect(order).toEqual(["logout", "navigate"]);
    });

    it("sends a platform admin to platform sign in (spec 0002 AC-16)", async () => {
        const store = configureStore({ reducer: { auth: authReducer } });
        store.dispatch(login(stubAdminUser("platform@careconnect.test")));
        const { result } = renderHook(() => useSignOut(), {
            wrapper: ({ children }) => (
                <TestProviders store={store}>{children}</TestProviders>
            ),
        });

        await act(async () => {
            await result.current();
        });

        expect(router.replace).toHaveBeenCalledWith("/platform/sign-in");
    });

    it("never adds a next parameter on purpose sign out", async () => {
        const store = signedInStore();
        const { result } = renderHook(() => useSignOut(), {
            wrapper: ({ children }) => (
                <TestProviders store={store}>{children}</TestProviders>
            ),
        });

        await act(async () => {
            await result.current();
        });

        expect(router.replace.mock.calls[0][0]).not.toContain("next=");
    });
});

describe("SignOutButton", () => {
    it("signs out through the same hook", async () => {
        const user = userEvent.setup();
        const store = signedInStore();
        render(
            <TestProviders store={store}>
                <SignOutButton />
            </TestProviders>,
        );

        await user.click(screen.getByRole("button", { name: "Sign out" }));

        await waitFor(() =>
            expect(router.replace).toHaveBeenCalledWith("/sign-in"),
        );
        expect(store.getState().auth.isAuthenticated).toBe(false);
    });

    it("renders nothing when signed out", () => {
        const store = configureStore({ reducer: { auth: authReducer } });
        const { container } = render(
            <TestProviders store={store}>
                <SignOutButton />
            </TestProviders>,
        );
        expect(container).toBeEmptyDOMElement();
    });
});
