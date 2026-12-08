import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Switch } from "./switch";

describe("Switch", () => {
    it("toggles when nothing blocks it", async () => {
        const user = userEvent.setup();
        const onCheckedChange = vi.fn();
        render(
            <Switch aria-label="Active" onCheckedChange={onCheckedChange} />,
        );

        await user.click(screen.getByRole("switch", { name: "Active" }));

        expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything());
    });

    it("stays focusable but refuses a change when aria disabled", async () => {
        const user = userEvent.setup();
        const onCheckedChange = vi.fn();
        render(
            <Switch
                aria-label="Active"
                defaultChecked
                ariaDisabled
                onCheckedChange={onCheckedChange}
            />,
        );
        const toggle = screen.getByRole("switch", { name: "Active" });

        await user.tab();
        expect(toggle).toHaveFocus();
        expect(toggle).toHaveAttribute("aria-disabled", "true");

        await user.click(toggle);
        await user.keyboard(" ");

        expect(onCheckedChange).not.toHaveBeenCalled();
        expect(toggle).toBeChecked();
    });

    it("refuses a change when read only", async () => {
        const user = userEvent.setup();
        const onCheckedChange = vi.fn();
        render(
            <Switch
                aria-label="Active"
                readOnly
                onCheckedChange={onCheckedChange}
            />,
        );
        const toggle = screen.getByRole("switch", { name: "Active" });

        await user.click(toggle);

        expect(onCheckedChange).not.toHaveBeenCalled();
        expect(toggle).not.toBeChecked();
        expect(toggle).not.toHaveAttribute("aria-disabled");
    });
});
