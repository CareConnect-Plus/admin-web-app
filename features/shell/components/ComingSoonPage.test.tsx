import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import type { Portal } from "@/lib/api/types";
import { PERMISSIONS } from "@/features/permissions/types";

import { ComingSoonPage } from "./ComingSoonPage";

// covers: spec 0004 AC-18 (title from the portal's own label)

function renderFor(portal: Portal, href: string) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(
        login({
            ...stubAdminUser(
                portal === "PLATFORM"
                    ? "platform@careconnect.test"
                    : "admin@careconnect.test",
            ),
            permissions: [...PERMISSIONS],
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
        renderFor("TENANT", "/roles");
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
        renderFor("PLATFORM", "/roles");
        expect(
            screen.getByRole("heading", { level: 1, name: "Roles" }),
        ).toBeInTheDocument();
    });

    it("says the page is on the way", () => {
        renderFor("PLATFORM", "/tenants");
        expect(screen.getByText("This page is on the way")).toBeInTheDocument();
    });
});
