import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";

const nav = vi.hoisted(() => ({ pathname: "/", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
    usePathname: () => nav.pathname,
    useRouter: () => ({ replace: nav.replace }),
}));

import AdminLayout from "./layout";
import Home from "./page";

// covers: AC-7 (every page in the (admin) group goes through the guard; home lives in the group)

function renderInLayout(signedIn: boolean) {
    const store = configureStore({ reducer: { auth: authReducer } });
    if (signedIn) {
        store.dispatch(
            login({
                id: "stub",
                name: "Stub",
                email: "a@careconnect.test",
                role: "SUPPORT_AGENT",
                permissions: [],
            }),
        );
    }
    return render(
        <Provider store={store}>
            <AdminLayout>
                <Home />
            </AdminLayout>
        </Provider>,
    );
}

beforeEach(() => {
    nav.pathname = "/";
    nav.replace.mockClear();
});

describe("(admin) layout", () => {
    it("hides home and sends a signed out visitor to sign in", () => {
        const { container } = renderInLayout(false);
        expect(container).toBeEmptyDOMElement();
        expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2F");
    });

    it("shows home with its sign out button to a signed in admin", () => {
        renderInLayout(true);
        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Welcome to the CareConnect Admin",
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Sign out" }),
        ).toBeInTheDocument();
    });
});
