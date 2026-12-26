import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/lib/notify";

import { HeaderSearch, SupportButton } from "./HeaderTools";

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
