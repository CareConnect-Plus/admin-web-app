import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/lib/test/TestProviders";

import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { Permission } from "@/features/permissions/types";
import type { Portal } from "@/lib/api/types";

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

const KYC: Permission[] = [
    "CARE_STAFF.read",
    "CARE_STAFF.write",
    "VISITS_OPERATIONS.read",
];
const SUPPORT: Permission[] = ["COMMUNICATION.read", "VISITS_OPERATIONS.read"];

function signedInStore(permissions: Permission[]) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(
        login({
            ...stubAdminUser("a@careconnect.test"),
            permissions,
        }),
    );
    return store;
}

function setup(
    next: string | null,
    store = configureStore({ reducer: { auth: authReducer } }),
    portal: Portal = "TENANT",
) {
    nav.next = next;
    const view = render(
        <TestProviders store={store}>
            <SignInScreen portal={portal} />
        </TestProviders>,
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

    // covers: spec 0002 AC-1a (the portal switch keeps next, per route)
    it("links to the platform sign in, keeping next", () => {
        setup("/settings");
        expect(
            screen.getByRole("link", {
                name: "Sign in to the platform console",
            }),
        ).toHaveAttribute("href", "/platform/sign-in?next=%2Fsettings");
    });

    it("links to the organisation sign in from the platform, with no next", () => {
        setup(null, undefined, "PLATFORM");
        expect(
            screen.getByRole("link", { name: "Sign in to your organisation" }),
        ).toHaveAttribute("href", "/sign-in");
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
                    ...stubAdminUser("kyc@careconnect.test"),
                    permissions: KYC,
                }),
            );
        });

        expect(nav.replace).toHaveBeenCalledTimes(1);
        expect(nav.replace).toHaveBeenCalledWith("/kyc");
        expect(container).toBeEmptyDOMElement();
    });
});
