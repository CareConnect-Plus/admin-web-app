import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";

import { DisabledReason } from "./disabled-reason";

// covers: AC-28

function renderBlocked(onClick = vi.fn()) {
    render(
        <TooltipProvider delay={0}>
            <button type="button">Before</button>
            <DisabledReason reason="No changes yet">
                <Button onClick={onClick}>Save changes</Button>
            </DisabledReason>
        </TooltipProvider>,
    );
    return {
        onClick,
        button: screen.getByRole("button", { name: "Save changes" }),
    };
}

describe("DisabledReason", () => {
    it("marks the control aria-disabled and describes it with the reason", () => {
        const { button } = renderBlocked();
        expect(button).toHaveAttribute("aria-disabled", "true");
        expect(button).toHaveAccessibleDescription("No changes yet");
    });

    it("keeps the control in the tab order with no extra stop before it", async () => {
        const user = userEvent.setup();
        const { button } = renderBlocked();

        await user.tab();
        await user.tab();

        expect(button).toHaveFocus();
    });

    it("does nothing when clicked", async () => {
        const user = userEvent.setup();
        const { button, onClick } = renderBlocked();

        await user.click(button);

        expect(onClick).not.toHaveBeenCalled();
    });

    it("keeps an existing aria-describedby alongside the reason", () => {
        render(
            <TooltipProvider>
                <p id="extra">Saved 2 mins ago</p>
                <DisabledReason reason="No changes yet">
                    <Button aria-describedby="extra">Save changes</Button>
                </DisabledReason>
            </TooltipProvider>,
        );
        expect(screen.getByRole("button")).toHaveAccessibleDescription(
            "Saved 2 mins ago No changes yet",
        );
    });

    it("shows the reason in a tooltip on hover", async () => {
        const user = userEvent.setup();
        const { button } = renderBlocked();

        await user.hover(button);

        await waitFor(() =>
            expect(
                document.querySelector("[data-slot=tooltip-content]"),
            ).toHaveTextContent("No changes yet"),
        );
    });
});
