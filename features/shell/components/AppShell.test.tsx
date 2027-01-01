import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/lib/test/TestProviders";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { PERMISSIONS } from "@/features/permissions/types";
import { getLastActivityAt } from "@/lib/activity";

const nav = vi.hoisted(() => ({ pathname: "/", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
    usePathname: () => nav.pathname,
    useRouter: () => ({ replace: nav.replace, push: vi.fn() }),
}));

import { AppShell } from "./AppShell";

// covers: spec 0004 AC-14 (skip link first, main target), AC-14a (only the
// page content remounts on navigation), AC-15 (tab order), AC-16 (drawer)

/** The platform keeps its Settings group in the sidebar. */
const PLATFORM_ADMIN: AdminUser = {
    ...stubAdminUser("platform@careconnect.test"),
    permissions: [...PERMISSIONS],
};

const SUPER_ADMIN: AdminUser = {
    ...stubAdminUser("admin@careconnect.test"),
    email: "someone@careconnect.test",
    permissions: [...PERMISSIONS],
};

function makeStore(user: AdminUser) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(user));
    return store;
}

function renderShell(
    children: React.ReactNode = <p>Page body</p>,
    user: AdminUser = SUPER_ADMIN,
) {
    const store = makeStore(user);
    const ui = (content: React.ReactNode) => (
        <TestProviders store={store}>
            <AppShell>{content}</AppShell>
        </TestProviders>
    );
    const result = render(ui(children));
    return {
        ...result,
        navigateTo(pathname: string, content: React.ReactNode = children) {
            nav.pathname = pathname;
            result.rerender(ui(content));
        },
    };
}

function hamburger() {
    return screen.getByRole("button", { name: "Open navigation" });
}

beforeEach(() => {
    nav.pathname = "/";
    nav.replace.mockClear();
});

describe("AppShell layout", () => {
    it("puts the skip link first in the tab order", async () => {
        const user = userEvent.setup();
        renderShell();

        await user.tab();

        expect(
            screen.getByRole("link", { name: "Skip to main content" }),
        ).toHaveFocus();
    });

    it("gives the skip link a focusable main to land on", () => {
        renderShell();
        const main = screen.getByRole("main");
        expect(
            screen.getByRole("link", { name: "Skip to main content" }),
        ).toHaveAttribute("href", `#${main.id}`);
        expect(main).toHaveAttribute("id", "main-content");
        expect(main).toHaveAttribute("tabindex", "-1");
    });

    it("tabs through the sidebar before the header, and the header before the page", async () => {
        const user = userEvent.setup();
        renderShell(<button type="button">Page action</button>);
        const sidebarNav = screen.getByRole("navigation", { name: "Main" });
        const header = screen.getByRole("banner");

        const zones: string[] = [];
        for (let i = 0; i < 40; i++) {
            await user.tab();
            const el = document.activeElement;
            if (!el || el === document.body) break;
            const zone = sidebarNav.contains(el)
                ? "sidebar"
                : header.contains(el)
                  ? "header"
                  : screen.getByRole("main").contains(el)
                    ? "main"
                    : "other";
            if (zones.at(-1) !== zone) zones.push(zone);
            if (zone === "main") break;
        }

        const order = zones.filter(zone => zone !== "other");
        expect(order).toEqual(["sidebar", "header", "main"]);
    });

    it("renders the page content inside main", () => {
        renderShell();
        expect(
            within(screen.getByRole("main")).getByText("Page body"),
        ).toBeInTheDocument();
    });
});

describe("AppShell drawer", () => {
    it("opens a Navigation drawer holding a second Main nav", async () => {
        const user = userEvent.setup();
        renderShell();
        expect(
            screen.getAllByRole("navigation", { name: "Main" }),
        ).toHaveLength(1);

        await user.click(hamburger());

        const drawer = await screen.findByRole("dialog", {
            name: "Navigation",
        });
        expect(
            within(drawer).getByRole("navigation", { name: "Main" }),
        ).toBeInTheDocument();
        // The fixed sidebar is still mounted, just hidden behind the modal.
        expect(
            screen.getAllByRole("navigation", { name: "Main", hidden: true }),
        ).toHaveLength(2);
    });

    it("hides the page behind the open drawer from assistive tech", async () => {
        const user = userEvent.setup();
        renderShell();

        await user.click(hamburger());
        await screen.findByRole("dialog", { name: "Navigation" });

        expect(
            screen.getAllByRole("navigation", { name: "Main" }),
        ).toHaveLength(1);
        expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    });

    it("closes with the close button and returns focus to the hamburger", async () => {
        const user = userEvent.setup();
        renderShell();

        await user.click(hamburger());
        const drawer = await screen.findByRole("dialog", {
            name: "Navigation",
        });
        await user.click(
            within(drawer).getByRole("button", { name: "Close navigation" }),
        );

        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(hamburger()).toHaveFocus();
        expect(
            screen.getAllByRole("navigation", { name: "Main" }),
        ).toHaveLength(1);
    });

    it("closes on Esc and returns focus to the hamburger", async () => {
        const user = userEvent.setup();
        renderShell();

        await user.click(hamburger());
        await screen.findByRole("dialog", { name: "Navigation" });
        await user.keyboard("{Escape}");

        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(hamburger()).toHaveFocus();
    });

    it("closes after a navigation", async () => {
        const user = userEvent.setup();
        const shell = renderShell();

        await user.click(hamburger());
        await screen.findByRole("dialog", { name: "Navigation" });
        shell.navigateTo("/reports");

        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
    });

    it("keeps Tab inside the drawer, wrapping from the last control to the first", async () => {
        const user = userEvent.setup();
        renderShell();

        const trigger = hamburger();
        await user.click(trigger);
        const drawer = await screen.findByRole("dialog", {
            name: "Navigation",
        });
        within(drawer)
            .getByRole("button", { name: "Close navigation" })
            .focus();
        await user.tab();

        // Base UI moves focus back in on the next animation frame.
        await waitFor(() =>
            expect(within(drawer).getAllByRole("link")[0]).toHaveFocus(),
        );
        expect(trigger).not.toHaveFocus();
    });

    it("keeps Shift+Tab inside the drawer, wrapping from the first control to the last", async () => {
        const user = userEvent.setup();
        renderShell();

        await user.click(hamburger());
        const drawer = await screen.findByRole("dialog", {
            name: "Navigation",
        });
        const first = within(drawer).getAllByRole("link")[0];
        first.focus();
        await user.tab({ shift: true });

        await waitFor(() =>
            expect(
                within(drawer).getByRole("button", {
                    name: "Close navigation",
                }),
            ).toHaveFocus(),
        );
    });
});

describe("AppShell navigation", () => {
    it("keeps the sidebar and header mounted when the page changes", () => {
        const shell = renderShell();
        const sidebarNav = screen.getByRole("navigation", { name: "Main" });
        const header = screen.getByRole("banner");

        shell.navigateTo("/reports", <p>Reports body</p>);

        expect(screen.getByRole("navigation", { name: "Main" })).toBe(
            sidebarNav,
        );
        expect(screen.getByRole("banner")).toBe(header);
    });

    it("keeps header state (typed search) but gives the page a fresh mount", async () => {
        const user = userEvent.setup();
        const page = <input aria-label="Page field" />;
        const shell = renderShell(page);
        await user.type(
            screen.getByRole("searchbox", { name: "Search" }),
            "ada",
        );
        await user.type(
            screen.getByRole("textbox", { name: "Page field" }),
            "x",
        );

        shell.navigateTo("/reports", page);

        expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue(
            "ada",
        );
        expect(screen.getByRole("textbox", { name: "Page field" })).toHaveValue(
            "",
        );
    });

    it("keeps the Settings group open state when moving between settings pages", async () => {
        const user = userEvent.setup();
        const shell = renderShell(undefined, PLATFORM_ADMIN);
        const sidebarNav = screen.getByRole("navigation", { name: "Main" });
        const settings = within(sidebarNav).getByRole("button", {
            name: "Settings",
        });
        await user.click(settings);

        shell.navigateTo("/settings/sessions");

        expect(
            within(sidebarNav).getByRole("button", { name: "Settings" }),
        ).toHaveAttribute("aria-expanded", "true");
    });
});

describe("AppShell organisation menu in the drawer", () => {
    it("closes the drawer when a settings page is followed", async () => {
        const user = userEvent.setup();
        renderShell();

        await user.click(hamburger());
        const drawer = await screen.findByRole("dialog", {
            name: "Navigation",
        });
        await user.click(
            within(drawer).getByRole("button", { name: /Bright Care/ }),
        );
        await user.click(
            await screen.findByRole("menuitem", { name: "Role management" }),
        );

        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
    });
});

// covers: spec 0017 AC-15
describe("activity", () => {
    it("reports clicks and keys on any page, until the shell goes", async () => {
        const user = userEvent.setup();
        const { unmount } = renderShell();
        const now = vi.spyOn(Date, "now");
        const later = getLastActivityAt() + 60_000;

        now.mockReturnValue(later);
        await user.click(screen.getByText("Page body"));
        expect(getLastActivityAt()).toBe(later);
        now.mockReturnValue(later + 1000);
        await user.keyboard("a");
        expect(getLastActivityAt()).toBe(later + 1000);

        unmount();
        now.mockReturnValue(later + 2000);
        await user.keyboard("a");
        expect(getLastActivityAt()).toBe(later + 1000);
        now.mockRestore();
    });
});
