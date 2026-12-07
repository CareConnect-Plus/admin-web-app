import { configureStore } from "@reduxjs/toolkit";
import { render, screen, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { PERMISSIONS } from "@/features/permissions/types";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

import { HomeWelcome } from "./HomeWelcome";

// covers: spec 0004 AC-17 (home welcome, one card per visible section,
// empty state), AC-6 (cards follow the same visibility as the sidebar)

const KYC_OFFICER: AdminUser = {
    ...stubAdminUser("kyc@careconnect.test"),
    fullName: "Ada Obi",
    email: "kyc@careconnect.test",
    permissions: stubAdminUser("kyc@careconnect.test").permissions,
};

function renderHome(user: AdminUser | null) {
    const store = configureStore({ reducer: { auth: authReducer } });
    if (user) store.dispatch(login(user));
    return render(
        <Provider store={store}>
            <HomeWelcome />
        </Provider>,
    );
}

function cards() {
    const region = screen.getByRole("region", { name: "Your sections" });
    return within(region).getAllByRole("link");
}

describe("HomeWelcome", () => {
    it("greets the admin by name with their role and portal", () => {
        renderHome(KYC_OFFICER);
        expect(
            screen.getByRole("heading", { level: 1, name: "Welcome, Ada Obi" }),
        ).toBeInTheDocument();
        expect(
            screen.getByText("KYC Officer, Tenant portal"),
        ).toBeInTheDocument();
    });

    it("names the Platform portal for a Platform admin", () => {
        renderHome({
            ...KYC_OFFICER,
            role: stubAdminUser("platform@careconnect.test").role,
            portal: "PLATFORM",
            permissions: [...PERMISSIONS],
        });
        expect(
            screen.getByText("Platform Owner, Platform portal"),
        ).toBeInTheDocument();
    });

    it("shows one card per visible section, never one for Dashboard", () => {
        renderHome(KYC_OFFICER);
        const links = cards();
        expect(links).toHaveLength(1);
        expect(links[0]).toHaveTextContent("People & Care");
        expect(links[0]).toHaveTextContent("KYC, Users, Supervisors");
        expect(
            screen.queryByRole("link", { name: /Dashboard/ }),
        ).not.toBeInTheDocument();
    });

    it("sends a card to its first visible page", () => {
        renderHome({
            ...KYC_OFFICER,
            permissions: ["SYSTEM_CONFIGURATION.read"],
        });
        const settings = cards().find(link =>
            link.textContent?.startsWith("Settings"),
        );
        // Without Access Management the card skips Roles, Users and Sessions.
        expect(settings).toHaveAttribute("href", "/settings/staff");
        expect(settings).not.toHaveTextContent("Role Management");
    });

    it("sends the Settings card to its first visible page", () => {
        renderHome({
            ...KYC_OFFICER,
            role: stubAdminUser("admin@careconnect.test").role,
            permissions: [...PERMISSIONS],
        });
        const settings = cards().find(link =>
            link.textContent?.startsWith("Settings"),
        );
        expect(settings).toHaveAttribute("href", "/roles");
    });

    it("shows an empty state when the admin can open no section", () => {
        renderHome({ ...KYC_OFFICER, permissions: [] });
        expect(screen.getByText("Nothing to show yet")).toBeInTheDocument();
        expect(
            screen.getByText("Ask your administrator for access to a section."),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("region", { name: "Your sections" }),
        ).not.toBeInTheDocument();
    });

    it("renders nothing when no one is signed in", () => {
        const { container } = renderHome(null);
        expect(container).toBeEmptyDOMElement();
    });

    it("no longer shows a Sign out button on the home page", () => {
        renderHome(KYC_OFFICER);
        expect(
            screen.queryByRole("button", { name: "Sign out" }),
        ).not.toBeInTheDocument();
    });
});
