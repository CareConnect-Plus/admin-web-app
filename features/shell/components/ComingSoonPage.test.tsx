import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminPortal } from "@/features/auth/types";
import { DEFAULT_ROLE_PERMISSIONS } from "@/features/permissions/catalog";

import { ComingSoonPage } from "./ComingSoonPage";

// covers: spec 0004 AC-18 (title from the portal's own label)

function renderFor(portal: AdminPortal, href: string) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(
        login({
            id: "stub",
            name: "Stub",
            email: "a@careconnect.test",
            role: "SUPER_ADMIN",
            portal,
            permissions: [...DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN],
        }),
    );
    render(
        <Provider store={store}>
            <ComingSoonPage href={href} />
        </Provider>,
    );
}

describe("ComingSoonPage", () => {
    it("titles /roles by the Tenant label in the Tenant portal", () => {
        renderFor("tenant", "/roles");
        expect(
            screen.getByRole("heading", { level: 1, name: "Role Management" }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Role Management is being built. Check back soon.",
            ),
        ).toBeInTheDocument();
    });

    it("titles /roles by the Platform label in the Platform portal", () => {
        renderFor("platform", "/roles");
        expect(
            screen.getByRole("heading", { level: 1, name: "Roles" }),
        ).toBeInTheDocument();
    });

    it("says the page is on the way", () => {
        renderFor("platform", "/tenants");
        expect(screen.getByText("This page is on the way")).toBeInTheDocument();
    });
});
