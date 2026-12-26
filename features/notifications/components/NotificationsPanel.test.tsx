import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { NotificationsPanel } from "./NotificationsPanel";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

// covers: the notifications slide out panel on stub data (feature 17 UI only);
// spec 0004 AC-15 (closes on Esc and returns focus to its trigger)

async function openPanel() {
    const user = userEvent.setup();
    render(<NotificationsPanel />);
    const bell = screen.getByRole("button", { name: /^Notifications/ });
    await user.click(bell);
    const panel = await screen.findByRole("dialog", { name: "Notifications" });
    return { user, bell, panel };
}

describe("NotificationsPanel", () => {
    it("names the unread count on the bell", () => {
        render(<NotificationsPanel />);
        expect(
            screen.getByRole("button", { name: "Notifications, 5 unread" }),
        ).toBeInTheDocument();
    });

    it("groups notifications under Today and Yesterday", async () => {
        const { panel } = await openPanel();
        const today = within(panel).getByRole("region", { name: /^Today · / });
        const yesterday = within(panel).getByRole("region", {
            name: /^Yesterday · /,
        });
        expect(within(today).getAllByRole("listitem")).toHaveLength(3);
        expect(within(yesterday).getAllByRole("listitem")).toHaveLength(3);
        expect(
            within(today).getByRole("link", {
                name: /View alert: EWS\/NEWS2 threshold breach/,
            }),
        ).toHaveAttribute("href", "/escalations");
        expect(within(panel).getAllByText("Unread")).toHaveLength(5);
    });

    it("filters by category with one chip pressed at a time", async () => {
        const { user, panel } = await openPanel();
        const all = within(panel).getByRole("button", { name: "All" });
        const earnings = within(panel).getByRole("button", {
            name: "Earnings",
        });
        expect(all).toHaveAttribute("aria-pressed", "true");

        await user.click(earnings);

        expect(earnings).toHaveAttribute("aria-pressed", "true");
        expect(all).toHaveAttribute("aria-pressed", "false");
        expect(within(panel).getAllByRole("listitem")).toHaveLength(1);
        expect(panel).toHaveTextContent("Settlement processed");
    });

    it("closes on Esc and returns focus to the bell", async () => {
        const { user, bell } = await openPanel();
        await user.keyboard("{Escape}");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(bell).toHaveFocus();
    });

    it("closes from the close button", async () => {
        const { user } = await openPanel();
        await user.click(
            screen.getByRole("button", { name: "Close notifications" }),
        );
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
});
