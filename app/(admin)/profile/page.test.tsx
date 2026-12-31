import { configureStore } from "@reduxjs/toolkit";
import { render, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
    usePathname: () => "/profile",
    useRouter: () => ({ replace: nav.replace }),
}));

import AdminLayout from "../layout";
import ProfilePage from "./page";

// covers: spec 0033 AC-1, AC-2, through the real layout and route guard

function renderPage(user: AdminUser | null) {
    const store = configureStore({ reducer: { auth: authReducer } });
    if (user) store.dispatch(login(user));
    render(
        <NuqsTestingAdapter>
            <TestProviders store={store}>
                <AdminLayout>
                    <ProfilePage />
                </AdminLayout>
            </TestProviders>
        </NuqsTestingAdapter>,
    );
}

beforeEach(() => {
    nav.replace.mockClear();
});

describe("/profile", () => {
    it.each([
        ["a super admin", "platform@careconnect.test", "PLATFORM"],
        ["a tenant admin", "anyone@careconnect.test", "TENANT"],
    ])("opens for %s and is named in the header", (_, email, portal) => {
        const user = stubAdminUser(email);
        expect(user.portal).toBe(portal);
        renderPage(user);

        expect(
            screen.getByRole("heading", { level: 1, name: "My Profile" }),
        ).toBeInTheDocument();
        // The top bar's own label; the page title is "My Profile".
        expect(screen.getByText("Profile")).toBeInTheDocument();
        expect(screen.getByLabelText("Role")).toHaveValue(user.role.name);
        expect(nav.replace).not.toHaveBeenCalled();
    });

    it("needs no permission, as it is the admin's own account", () => {
        renderPage({
            ...stubAdminUser("platform@careconnect.test"),
            permissions: [],
        });
        expect(
            screen.getByRole("heading", { level: 1, name: "My Profile" }),
        ).toBeInTheDocument();
    });

    it("marks no sidebar page as the current one", () => {
        renderPage(stubAdminUser("platform@careconnect.test"));
        const links = within(
            screen.getByRole("navigation", { name: "Main" }),
        ).getAllByRole("link");
        expect(links.length).toBeGreaterThan(0);
        for (const link of links) {
            expect(link).not.toHaveAttribute("aria-current");
        }
    });

    it("sends a signed out visitor to sign in", () => {
        renderPage(null);
        expect(screen.queryByText("My Profile")).not.toBeInTheDocument();
        expect(nav.replace).toHaveBeenCalledTimes(1);
        expect(nav.replace.mock.calls[0][0]).toMatch(/^\/sign-in/);
    });
});
