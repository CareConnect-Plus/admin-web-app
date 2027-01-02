import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

import authReducer, {
    login,
    setAvatarUrl,
} from "@/features/auth/reducer/authSlice";
import { buildAccountNav } from "@/features/shell/nav";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace: router.replace }),
}));

import { OrganizationMenu } from "./OrganizationMenu";

// covers: the Figma organisation menu (4642:173210)

function renderMenu(email: string, activeHref: string | null = null) {
    const admin = stubAdminUser(email);
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(admin));
    render(
        <TestProviders store={store}>
            <OrganizationMenu
                accountNav={buildAccountNav(admin.portal, admin.permissions)}
                activeHref={activeHref}
            />
        </TestProviders>,
    );
    return store;
}

const card = () => screen.getByRole("button", { name: /Bright Care/ });

beforeEach(() => {
    router.replace.mockClear();
});

describe("OrganizationMenu", () => {
    it("shows the organisation and email on the card", () => {
        renderMenu("admin@careconnect.test");
        expect(card()).toHaveTextContent("Bright Care");
        expect(card()).toHaveTextContent("admin@careconnect.test");
    });

    it("lists the settings pages as links, then Sign out, and marks the current one", async () => {
        const user = userEvent.setup();
        renderMenu("admin@careconnect.test", "/admins");
        await user.click(card());

        const menu = await screen.findByRole("menu");
        const items = within(menu).getAllByRole("menuitem");
        expect(
            items.map(item => [item.textContent, item.getAttribute("href")]),
        ).toEqual([
            ["Organization profile", "/settings"],
            ["Notification settings", "/settings/notifications"],
            ["Role management", "/roles"],
            ["Admin management", "/admins"],
            ["Session management", "/settings/sessions"],
            ["Sign out", null],
        ]);
        expect(
            items.filter(item => item.getAttribute("aria-current") === "page"),
        ).toEqual([
            within(menu).getByRole("menuitem", { name: "Admin management" }),
        ]);
        expect(menu).toHaveTextContent("Admin account");
        expect(menu).toHaveTextContent("Stub Tenant Admin");
    });

    it("shows only the account and Sign out to a role with no settings access", async () => {
        const user = userEvent.setup();
        renderMenu("kyc@careconnect.test");
        await user.click(card());

        const menu = await screen.findByRole("menu");
        expect(
            within(menu)
                .getAllByRole("menuitem")
                .map(item => item.textContent),
        ).toEqual(["Sign out"]);
        expect(menu).toHaveTextContent("Stub KYC Officer");
    });

    it("closes on Esc and returns focus to the card", async () => {
        const user = userEvent.setup();
        renderMenu("admin@careconnect.test");
        await user.click(card());
        await screen.findByRole("menu");
        await user.keyboard("{Escape}");

        await waitFor(() =>
            expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
        );
        expect(card()).toHaveFocus();
    });

    it("signs out and goes to sign in", async () => {
        const user = userEvent.setup();
        const store = renderMenu("admin@careconnect.test");
        await user.click(card());
        await user.click(
            await screen.findByRole("menuitem", { name: "Sign out" }),
        );

        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(router.replace).toHaveBeenCalledWith("/sign-in");
    });
});

/** jsdom never loads an image, so let every one succeed. */
function loadImages() {
    vi.stubGlobal(
        "Image",
        class {
            complete = true;
            naturalWidth = 1;
        },
    );
    onTestFinished(() => void vi.unstubAllGlobals());
}

describe("OrganizationMenu photo (spec 0033 AC-3)", () => {
    it("shows the admin's photo beside their name", async () => {
        loadImages();
        const src = "https://x.test/new.png";
        const store = renderMenu("admin@careconnect.test");
        act(
            () =>
                void store.dispatch(
                    setAvatarUrl({
                        userId: stubAdminUser("admin@careconnect.test").id,
                        avatarUrl: src,
                    }),
                ),
        );
        await userEvent.setup().click(card());
        const menu = await screen.findByRole("menu");
        await waitFor(() =>
            expect(menu.querySelector(`img[src="${src}"]`)).toBeInTheDocument(),
        );
    });
});
