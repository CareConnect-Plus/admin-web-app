import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { Permission } from "@/features/permissions/types";

const nav = vi.hoisted(() => ({
    next: null as string | null,
    replace: vi.fn(),
}));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace: nav.replace }),
    useSearchParams: () =>
        new URLSearchParams(nav.next ? { next: nav.next } : {}),
}));

import { SignInScreen } from "./SignInScreen";

// covers: AC-9 (lands on a safe, allowed next, else home), AC-10 (SignInScreen owns the only redirect off /sign-in)

const KYC: Permission[] = ["kyc.view", "kyc.decide", "users.view"];
const SUPPORT: Permission[] = ["tickets.view", "users.view"];

function signedInStore(permissions: Permission[]) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(
        login({
            id: "stub",
            name: "Stub",
            email: "a@careconnect.test",
            role: "KYC_OFFICER",
            portal: "tenant",
            permissions,
        }),
    );
    return store;
}

function setup(
    next: string | null,
    store = configureStore({ reducer: { auth: authReducer } }),
) {
    nav.next = next;
    const view = render(
        <Provider store={store}>
            <SignInScreen />
        </Provider>,
    );
    return { ...view, store };
}

beforeEach(() => {
    nav.replace.mockClear();
    nav.next = null;
});

describe("SignInScreen while signed out", () => {
    it("shows the credentials step and does not navigate", () => {
        setup("/kyc");
        expect(
            screen.getByRole("heading", { level: 1, name: "Welcome back" }),
        ).toBeInTheDocument();
        expect(nav.replace).not.toHaveBeenCalled();
    });
});

describe("SignInScreen once signed in", () => {
    it("renders nothing and goes to next when the admin may open it", () => {
        const { container } = setup("/kyc?tab=pending", signedInStore(KYC));
        expect(container).toBeEmptyDOMElement();
        expect(nav.replace).toHaveBeenCalledWith("/kyc?tab=pending");
    });

    it("goes home when the admin may not open next", () => {
        setup("/kyc", signedInStore(SUPPORT));
        expect(nav.replace).toHaveBeenCalledWith("/");
    });

    it("goes home when there is no next", () => {
        setup(null, signedInStore(KYC));
        expect(nav.replace).toHaveBeenCalledWith("/");
    });

    it("goes home for an unsafe next", () => {
        setup("//evil.example", signedInStore(KYC));
        expect(nav.replace).toHaveBeenCalledWith("/");
    });

    it("navigates the moment login is dispatched on the code step", () => {
        const { store, container } = setup("/kyc");
        expect(nav.replace).not.toHaveBeenCalled();

        act(() => {
            store.dispatch(
                login({
                    id: "stub",
                    name: "Stub",
                    email: "kyc@careconnect.test",
                    role: "KYC_OFFICER",
                    portal: "tenant",
                    permissions: KYC,
                }),
            );
        });

        expect(nav.replace).toHaveBeenCalledTimes(1);
        expect(nav.replace).toHaveBeenCalledWith("/kyc");
        expect(container).toBeEmptyDOMElement();
    });
});
