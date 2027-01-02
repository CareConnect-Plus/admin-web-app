import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { TestProviders } from "@/lib/test/TestProviders";

import authReducer, {
    login,
    setAvatarUrl,
} from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace: router.replace }),
}));

import { AccountMenu } from "./AccountMenu";

// covers: spec 0004 AC-10 (account card), AC-11 (account menu and Sign out),
// AC-13 (header avatar opens the same menu), AC-15 (Esc returns focus)

const KYC_OFFICER: AdminUser = {
    ...stubAdminUser("kyc@careconnect.test"),
    email: "kyc@careconnect.test",
    permissions: stubAdminUser("kyc@careconnect.test").permissions,
};

function renderMenu(
    variant: "card" | "avatar",
    user: AdminUser | null = KYC_OFFICER,
) {
    const store = configureStore({ reducer: { auth: authReducer } });
    if (user) store.dispatch(login(user));
    const result = render(
        <TestProviders store={store}>
            <AccountMenu variant={variant} />
        </TestProviders>,
    );
    return { store, ...result };
}

function cardTrigger() {
    return screen.getByRole("button", {
        name: /Stub KYC Officer\s*KYC Officer/,
    });
}

/**
 * Base UI moves focus into an opened menu on the next animation frame, so
 * wait for it before sending arrow keys (a real hand is never that fast).
 */
async function focusInsideMenu() {
    const menu = await screen.findByRole("menu");
    await waitFor(() =>
        expect(menu).toContainElement(document.activeElement as HTMLElement),
    );
}

beforeEach(() => {
    router.replace.mockClear();
});

describe("AccountMenu card", () => {
    it("shows the initials, name and role label", () => {
        renderMenu("card");
        const card = cardTrigger();
        expect(card).toHaveTextContent("SO");
        expect(card).toHaveTextContent("Stub KYC Officer");
        expect(card).toHaveTextContent("KYC Officer");
    });

    it("opens a menu with name, role, email and Sign out", async () => {
        const user = userEvent.setup();
        renderMenu("card");

        await user.click(cardTrigger());

        const menu = await screen.findByRole("menu");
        expect(menu).toHaveTextContent("Stub KYC Officer");
        expect(menu).toHaveTextContent("KYC Officer");
        expect(menu).toHaveTextContent("kyc@careconnect.test");
        // Only Sign out is a menu item; the details are plain text.
        expect(
            within(menu)
                .getAllByRole("menuitem")
                .map(item => item.textContent),
        ).toEqual(["Sign out"]);
    });

    it("shows the email without surrounding spaces", async () => {
        const user = userEvent.setup();
        renderMenu("card", {
            ...KYC_OFFICER,
            email: "  kyc@careconnect.test ",
        });

        await user.click(cardTrigger());

        const menu = await screen.findByRole("menu");
        expect(
            within(menu).getByText("kyc@careconnect.test", { exact: true }),
        ).toBeInTheDocument();
    });

    it("closes on Esc and returns focus to the card", async () => {
        const user = userEvent.setup();
        renderMenu("card");
        const card = cardTrigger();

        await user.click(card);
        await screen.findByRole("menu");
        await user.keyboard("{Escape}");

        expect(screen.queryByRole("menu")).not.toBeInTheDocument();
        expect(card).toHaveFocus();
    });

    it("opens from the keyboard and moves to Sign out with the arrow key", async () => {
        const user = userEvent.setup();
        renderMenu("card");

        await user.tab();
        expect(cardTrigger()).toHaveFocus();
        await user.keyboard("{Enter}");
        await focusInsideMenu();
        await user.keyboard("{ArrowDown}");

        await waitFor(() =>
            expect(
                screen.getByRole("menuitem", { name: "Sign out" }),
            ).toHaveFocus(),
        );
    });

    it("signs out and goes to plain sign in", async () => {
        const user = userEvent.setup();
        const { store } = renderMenu("card");

        await user.click(cardTrigger());
        await user.click(
            await screen.findByRole("menuitem", { name: "Sign out" }),
        );

        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(store.getState().auth.user).toBeNull();
        expect(router.replace).toHaveBeenCalledTimes(1);
        expect(router.replace).toHaveBeenCalledWith("/sign-in");
    });

    it("signs out from the keyboard with Enter", async () => {
        const user = userEvent.setup();
        const { store } = renderMenu("card");

        await user.click(cardTrigger());
        await focusInsideMenu();
        await user.keyboard("{ArrowDown}{Enter}");

        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(router.replace).toHaveBeenCalledWith("/sign-in");
    });
});

describe("AccountMenu avatar", () => {
    it("is a button named for the admin, showing their initials", () => {
        renderMenu("avatar");
        const avatar = screen.getByRole("button", {
            name: "Account menu for Stub KYC Officer",
        });
        expect(avatar).toHaveTextContent("SO");
        expect(avatar).toHaveAttribute("aria-haspopup", "menu");
    });

    it("opens the same menu as the card", async () => {
        const user = userEvent.setup();
        renderMenu("avatar");

        await user.click(
            screen.getByRole("button", {
                name: "Account menu for Stub KYC Officer",
            }),
        );

        const menu = await screen.findByRole("menu");
        expect(menu).toHaveTextContent("kyc@careconnect.test");
        expect(
            within(menu).getByRole("menuitem", { name: "Sign out" }),
        ).toBeInTheDocument();
    });
});

// covers: spec 0033 AC-1
describe("AccountMenu profile link", () => {
    const openAvatarMenu = async (admin: AdminUser) => {
        const user = userEvent.setup();
        renderMenu("avatar", admin);
        await user.click(screen.getByRole("button", { name: /Account menu/ }));
        return screen.findByRole("menu");
    };

    it("links a tenant admin to their profile", async () => {
        const menu = await openAvatarMenu(KYC_OFFICER);
        expect(
            within(menu).getByRole("menuitem", { name: "View profile" }),
        ).toHaveAttribute("href", "/profile");
    });

    it("links a platform admin to theirs", async () => {
        const menu = await openAvatarMenu(
            stubAdminUser("platform@careconnect.test"),
        );
        expect(
            within(menu)
                .getAllByRole("menuitem")
                .map(item => item.textContent),
        ).toEqual(["View profile", "Sign out"]);
        expect(
            within(menu).getByRole("menuitem", { name: "View profile" }),
        ).toHaveAttribute("href", "/profile");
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

describe("AccountMenu photo (spec 0033 AC-3)", () => {
    it.each(["card", "avatar"] as const)(
        "shows a newly saved photo on the %s and in its open menu",
        async variant => {
            loadImages();
            const src = "https://x.test/new.png";
            const { store, container } = renderMenu(variant);
            expect(container.querySelector("img")).not.toBeInTheDocument();

            act(
                () =>
                    void store.dispatch(
                        setAvatarUrl({
                            userId: KYC_OFFICER.id,
                            avatarUrl: src,
                        }),
                    ),
            );
            await waitFor(() =>
                expect(container.querySelector("img")).toHaveAttribute(
                    "src",
                    src,
                ),
            );
            await userEvent.setup().click(screen.getByRole("button"));
            const menu = await screen.findByRole("menu");
            await waitFor(() =>
                expect(menu.querySelector("img")).toHaveAttribute("src", src),
            );
        },
    );
});

describe("AccountMenu signed out", () => {
    it("renders nothing", () => {
        const { container } = renderMenu("card", null);
        expect(container).toBeEmptyDOMElement();
    });
});
