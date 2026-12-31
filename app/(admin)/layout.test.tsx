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
        expect(links).toEqual(["Dashboard"]);
        expect(
            within(mainNav()).queryByRole("button", { name: "Settings" }),
        ).not.toBeInTheDocument();
    });

    it("marks the active section on a page under it", () => {
        nav.pathname = "/patients/pc-128";
        renderInLayout(
            stubAdminUser("anyone@careconnect.test"),
            <p>Patient page</p>,
        );
        expect(
            within(mainNav()).getByRole("link", { name: "People & Care" }),
        ).toHaveAttribute("aria-current", "page");
        // One link, so no row of page tabs (spec 0031).
        expect(
            screen.queryByRole("navigation", { name: "People & Care pages" }),
        ).not.toBeInTheDocument();
    });

    it("keeps Settings out of the tenant sidebar and names it in the header", () => {
        nav.pathname = "/settings/sessions";
        renderInLayout(
            stubAdminUser("anyone@careconnect.test"),
            <p>Sessions page</p>,
        );
        expect(
            within(mainNav()).queryByRole("button", { name: "Settings" }),
        ).not.toBeInTheDocument();
        expect(
            within(screen.getByRole("banner")).getByText("Settings"),
        ).toBeInTheDocument();
    });

    // covers: spec 0032 AC-2
    it.each([
        ["/settings", "Organization Profile"],
        ["/profile", "Profile"], // spec 0033 AC-2
        ["/settings/staff", "Settings"],
    ])("names %s as %s in the tenant header", (path, label) => {
        nav.pathname = path;
        renderInLayout(stubAdminUser("anyone@careconnect.test"), <p>Page</p>);
        expect(
            within(screen.getByRole("banner")).getByText(label),
        ).toBeInTheDocument();
    });

    // covers: spec 0033 AC-2
    it("names the profile in the platform header", () => {
        nav.pathname = "/profile";
        renderInLayout(stubAdminUser("platform@careconnect.test"), <p>Page</p>);
        expect(
            within(screen.getByRole("banner")).getByText("Profile"),
        ).toBeInTheDocument();
        expect(screen.getByText("Page")).toBeInTheDocument();
    });

    it("toggles the platform's Settings group", async () => {
        const user = userEvent.setup();
        renderInLayout(
            stubAdminUser("platform@careconnect.test"),
            <p>Platform page</p>,
        );
        const settings = within(mainNav()).getByRole("button", {
            name: "Settings",
        });
        expect(settings).toHaveAttribute("aria-expanded", "false");
        await user.click(settings);
        expect(settings).toHaveAttribute("aria-expanded", "true");
        expect(
            within(mainNav()).getByRole("link", { name: "Roles" }),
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
            "Support",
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

    it("shows the organisation on the tenant account card", () => {
        renderInLayout(KYC_OFFICER);
        const card = screen.getByRole("button", {
            name: /Bright Care\s*kyc@careconnect\.test/,
        });
        expect(card).toHaveAttribute("aria-haspopup", "menu");
    });
});
