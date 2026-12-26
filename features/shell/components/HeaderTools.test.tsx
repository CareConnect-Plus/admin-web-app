import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { Permission } from "@/features/permissions/types";
import { TestProviders } from "@/lib/test/TestProviders";
import { notify } from "@/lib/notify";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

import { HeaderSearch, SupportButton } from "./HeaderTools";

// covers: spec 0004 AC-13 (honest header tool stubs); spec 0016 AC-1 (the
// headset links to Support, tinted there, hidden without Support read)

afterEach(() => {
    vi.restoreAllMocks();
});

describe("HeaderSearch", () => {
    it("is a labelled search box with a Search placeholder", () => {
        render(<HeaderSearch />);
        expect(screen.getByRole("search")).toBeInTheDocument();
        expect(
            screen.getByRole("searchbox", { name: "Search" }),
        ).toHaveAttribute("placeholder", "Search");
    });

    it("says search is coming soon when you press Enter", async () => {
        const user = userEvent.setup();
        const info = vi.spyOn(notify, "info").mockImplementation(() => "");
        render(<HeaderSearch />);

        await user.type(
            screen.getByRole("searchbox", { name: "Search" }),
            "ada{Enter}",
        );

        expect(info).toHaveBeenCalledTimes(1);
        expect(info).toHaveBeenCalledWith("Search is coming soon.");
    });

    it("does nothing while you type, only on Enter", async () => {
        const user = userEvent.setup();
        const info = vi.spyOn(notify, "info").mockImplementation(() => "");
        render(<HeaderSearch />);

        await user.type(
            screen.getByRole("searchbox", { name: "Search" }),
            "ada",
        );

        expect(info).not.toHaveBeenCalled();
    });

    it("keeps what you typed after Enter (the page does not reload)", async () => {
        const user = userEvent.setup();
        vi.spyOn(notify, "info").mockImplementation(() => "");
        render(<HeaderSearch />);
        const box = screen.getByRole("searchbox", { name: "Search" });

        await user.type(box, "ada{Enter}");

        expect(box).toHaveValue("ada");
    });
});

function renderSupportButton(permissions: Permission[]) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(
        login({ ...stubAdminUser("admin@careconnect.test"), permissions }),
    );
    return render(
        <TestProviders store={store}>
            <SupportButton />
        </TestProviders>,
    );
}

describe("SupportButton", () => {
    afterEach(() => {
        nav.pathname = "/";
    });

    it("links to Support for an admin with Support read", () => {
        renderSupportButton(["SUPPORT.read"]);

        const link = screen.getByRole("link", { name: "Support" });
        expect(link).toHaveAttribute("href", "/support");
        expect(link).not.toHaveAttribute("aria-current");
    });

    it("marks itself current on a Support page", () => {
        nav.pathname = "/support/TCK-1044";
        renderSupportButton(["SUPPORT.read"]);

        expect(screen.getByRole("link", { name: "Support" })).toHaveAttribute(
            "aria-current",
            "page",
        );
    });

    it("is hidden from an admin without Support read", () => {
        renderSupportButton(["COMMUNICATION.read"]);

        expect(
            screen.queryByRole("link", { name: "Support" }),
        ).not.toBeInTheDocument();
    });
});
