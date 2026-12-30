import { configureStore } from "@reduxjs/toolkit";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/lib/test/TestProviders";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { PERMISSIONS } from "@/features/permissions/types";

const nav = vi.hoisted(() => ({ pathname: "/", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
    usePathname: () => nav.pathname,
    useRouter: () => ({ replace: nav.replace }),
}));

import AdminLayout from "./layout";
import Home from "./page";

// covers: spec 0003 AC-7 (every page in the (admin) group goes through the guard);
// spec 0004 AC-6, AC-7, AC-9, AC-11, AC-12, AC-13, AC-14, AC-19

const KYC_OFFICER: AdminUser = {
    ...stubAdminUser("kyc@careconnect.test"),
    fullName: "Ada Obi",
    email: "kyc@careconnect.test",
    permissions: stubAdminUser("kyc@careconnect.test").permissions,
};

function renderInLayout(
    user: AdminUser | null,
    children: React.ReactNode = <Home />,
) {
    const store = configureStore({ reducer: { auth: authReducer } });
    if (user) store.dispatch(login(user));
    const result = render(
        <NuqsTestingAdapter>
            <TestProviders store={store}>
                <AdminLayout>{children}</AdminLayout>
            </TestProviders>
        </NuqsTestingAdapter>,
    );
    return { store, ...result };
}

function mainNav() {
    // The drawer is closed, so only the fixed sidebar's nav exists.
    return screen.getByRole("navigation", { name: "Main" });
}

beforeEach(() => {
    nav.pathname = "/";
    nav.replace.mockClear();
});

describe("(admin) layout", () => {
    it("renders nothing and sends a signed out visitor to sign in", () => {
        const { container } = renderInLayout(null);
        expect(container).toBeEmptyDOMElement();
        expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2F");
    });

    it("shows the shell and the dashboard to a signed in admin", () => {
        renderInLayout(KYC_OFFICER);
        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Operational Dashboard",
            }),
        ).toBeInTheDocument();
        expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
        expect(
            screen.getByRole("link", { name: "Skip to main content" }),
        ).toHaveAttribute("href", "#main-content");
    });

    it("lists only the sections a KYC Officer may open", () => {
        renderInLayout(KYC_OFFICER);
        const links = within(mainNav())
            .getAllByRole("link")
            .map(link => link.textContent);
        expect(links).toEqual(["Dashboard", "People & Care"]);
        expect(
            within(mainNav()).queryByRole("button", { name: "Settings" }),
        ).not.toBeInTheDocument();
    });

    it("marks the active section and shows its tabs", () => {
        nav.pathname = "/users";
        renderInLayout(KYC_OFFICER, <p>Users page</p>);
        expect(
            within(mainNav()).getByRole("link", { name: "People & Care" }),
        ).toHaveAttribute("aria-current", "page");
        const tabs = screen.getByRole("navigation", {
            name: "People & Care pages",
        });
        expect(
            within(tabs).getByRole("link", { name: "Users" }),
        ).toHaveAttribute("aria-current", "page");
        expect(
            within(tabs).getByRole("link", { name: "KYC" }),
        ).not.toHaveAttribute("aria-current");
    });

    it("opens Settings on a settings page and marks the right child", () => {
        nav.pathname = "/settings/staff";
        renderInLayout(
            {
                ...KYC_OFFICER,
                role: stubAdminUser("admin@careconnect.test").role,
                permissions: [...PERMISSIONS],
            },
            <p>Staff page</p>,
        );
        const settings = within(mainNav()).getByRole("button", {
            name: "Settings",
        });
        expect(settings).toHaveAttribute("aria-expanded", "true");
        expect(
            within(mainNav()).getByRole("link", {
                name: "Staff Configuration",
            }),
        ).toHaveAttribute("aria-current", "page");
        expect(
            within(mainNav()).getByRole("link", {
                name: "Organization Settings",
            }),
        ).not.toHaveAttribute("aria-current");
    });

    it("toggles the Settings group", async () => {
        const user = userEvent.setup();
        renderInLayout({
            ...KYC_OFFICER,
            role: stubAdminUser("admin@careconnect.test").role,
            permissions: [...PERMISSIONS],
        });
        const settings = within(mainNav()).getByRole("button", {
            name: "Settings",
        });
        expect(settings).toHaveAttribute("aria-expanded", "false");
        await user.click(settings);
        expect(settings).toHaveAttribute("aria-expanded", "true");
        expect(
            within(mainNav()).getByRole("link", { name: "Role Management" }),
        ).toBeVisible();
    });

    it("shows the Platform sidebar to a Platform Super Admin", () => {
        renderInLayout({
            ...KYC_OFFICER,
            role: stubAdminUser("platform@careconnect.test").role,
            portal: "PLATFORM",
            permissions: [...PERMISSIONS],
        });
        const links = within(mainNav())
            .getAllByRole("link")
            .map(link => link.textContent);
        expect(links.slice(0, 9)).toEqual([
            "Dashboard",
            "Tenant Management",
            "Subscription Plans",
            "Billings",
            "Subscription Renewals",
            "Platform Monitoring",
            "Operational Metrics",
            "Audit Logs",
            "Support & Escalation",
        ]);
        expect(links).not.toContain("People & Care");
    });

    it("signs out from the header account menu", async () => {
        const user = userEvent.setup();
        const { store } = renderInLayout(KYC_OFFICER);
        await user.click(
            screen.getByRole("button", { name: "Account menu for Ada Obi" }),
        );
        const menu = await screen.findByRole("menu");
        expect(
            within(menu).getByText("kyc@careconnect.test"),
        ).toBeInTheDocument();
        await user.click(
            within(menu).getByRole("menuitem", { name: "Sign out" }),
        );
        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(nav.replace).toHaveBeenLastCalledWith("/sign-in");
    });

    it("shows name and role on the sidebar account card", () => {
        renderInLayout(KYC_OFFICER);
        const card = screen.getByRole("button", {
            name: /Ada Obi\s*KYC Officer/,
        });
        expect(card).toHaveAttribute("aria-haspopup", "menu");
    });
});
