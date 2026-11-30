import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PlusIcon } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import { Button } from "./button";

// covers: AC-8 (loading, ariaDisabled, icon only label)

describe("Button", () => {
    it("runs onClick when pressed", async () => {
        const user = userEvent.setup();
        const onClick = vi.fn();
        render(<Button onClick={onClick}>Save</Button>);

        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("is not busy by default", () => {
        render(<Button>Save</Button>);
        expect(screen.getByRole("button")).not.toHaveAttribute("aria-busy");
    });

    describe("loading", () => {
        it("sets aria-busy, keeps the label and shows a hidden spinner", () => {
            render(
                <Button loading>
                    <PlusIcon data-icon="inline-start" aria-hidden="true" />
                    Save
                </Button>,
            );
            const button = screen.getByRole("button", { name: "Save" });
            expect(button).toHaveAttribute("aria-busy", "true");
            const spinner = button.querySelector("[data-slot=button-spinner]");
            expect(spinner).toHaveAttribute("aria-hidden", "true");
        });

        it("ignores clicks", async () => {
            const user = userEvent.setup();
            const onClick = vi.fn();
            render(
                <Button loading onClick={onClick}>
                    Save
                </Button>,
            );

            await user.click(screen.getByRole("button"));

            expect(onClick).not.toHaveBeenCalled();
        });

        it("does not submit its form when clicked", async () => {
            const user = userEvent.setup();
            const onSubmit = vi.fn((event: React.FormEvent) =>
                event.preventDefault(),
            );
            render(
                <form onSubmit={onSubmit}>
                    <Button type="submit" loading>
                        Sign in
                    </Button>
                </form>,
            );

            await user.click(screen.getByRole("button"));

            expect(onSubmit).not.toHaveBeenCalled();
        });

        it("stays focusable so focus is not lost mid submit", async () => {
            const user = userEvent.setup();
            render(<Button loading>Save</Button>);

            await user.tab();

            expect(screen.getByRole("button")).toHaveFocus();
        });
    });

    describe("ariaDisabled", () => {
        it("exposes aria-disabled and stays in the tab order", async () => {
            const user = userEvent.setup();
            render(<Button ariaDisabled>Save changes</Button>);

            await user.tab();

            const button = screen.getByRole("button", { name: "Save changes" });
            expect(button).toHaveAttribute("aria-disabled", "true");
            expect(button).toHaveFocus();
        });

        it("does nothing when clicked", async () => {
            const user = userEvent.setup();
            const onClick = vi.fn();
            render(
                <Button ariaDisabled onClick={onClick}>
                    Save changes
                </Button>,
            );

            await user.click(screen.getByRole("button"));

            expect(onClick).not.toHaveBeenCalled();
        });
    });

    it("leaves the tab order when plainly disabled", async () => {
        const user = userEvent.setup();
        render(
            <>
                <Button disabled>Off</Button>
                <Button>On</Button>
            </>,
        );

        await user.tab();

        expect(screen.getByRole("button", { name: "On" })).toHaveFocus();
        expect(screen.getByRole("button", { name: "Off" })).toBeDisabled();
    });

    it("names an icon only button by its aria-label", () => {
        render(
            <Button size="icon-sm" aria-label="Add user">
                <PlusIcon aria-hidden="true" />
            </Button>,
        );
        expect(
            screen.getByRole("button", { name: "Add user" }),
        ).toBeInTheDocument();
    });

    it("requires an aria-label on icon only sizes (type level)", () => {
        // @ts-expect-error icon sizes must carry an aria-label
        const element = <Button size="icon-md" />;
        expect(element).toBeTruthy();
    });
});
