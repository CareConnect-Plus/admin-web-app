import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/lib/notify";

import {
    HeaderSearch,
    NotificationsButton,
    SupportButton,
} from "./HeaderTools";

// covers: spec 0004 AC-13 (honest header tool stubs), AC-15 (popovers close
// on Esc and return focus to their trigger)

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

describe("NotificationsButton", () => {
    it("opens an empty popover with no notifications", async () => {
        const user = userEvent.setup();
        render(<NotificationsButton />);

        await user.click(screen.getByRole("button", { name: "Notifications" }));

        const popover = await screen.findByRole("dialog");
        expect(popover).toHaveTextContent("No notifications yet");
        expect(popover).toHaveTextContent("New alerts will show up here.");
    });

    it("closes on Esc and returns focus to the bell", async () => {
        const user = userEvent.setup();
        render(<NotificationsButton />);
        const bell = screen.getByRole("button", { name: "Notifications" });

        await user.click(bell);
        await screen.findByRole("dialog");
        await user.keyboard("{Escape}");

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(bell).toHaveFocus();
    });

    it("shows no unread dot or count (no feed until feature 17)", () => {
        render(<NotificationsButton />);
        const bell = screen.getByRole("button", { name: "Notifications" });
        // Only the hidden bell icon sits inside: no badge, dot or number.
        expect(bell.textContent).toBe("");
        expect(bell.children).toHaveLength(1);
        expect(bell.firstElementChild).toHaveAttribute("aria-hidden", "true");
    });
});

describe("SupportButton", () => {
    it("opens a popover that says support tools are on the way", async () => {
        const user = userEvent.setup();
        render(<SupportButton />);

        await user.click(screen.getByRole("button", { name: "Support" }));

        const popover = await screen.findByRole("dialog");
        expect(popover).toHaveTextContent("Support");
        expect(popover).toHaveTextContent(
            "Help and escalation tools are on the way.",
        );
    });

    it("can be opened from the keyboard", async () => {
        const user = userEvent.setup();
        render(<SupportButton />);

        await user.tab();
        expect(screen.getByRole("button", { name: "Support" })).toHaveFocus();
        await user.keyboard("{Enter}");

        expect(await screen.findByRole("dialog")).toBeInTheDocument();
    });
});
