import * as React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Trash2Icon } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import { BlockingDialog } from "./blocking-dialog";
import { ConfirmDialog } from "./confirm-dialog";
import { ReasonDialog } from "./reason-dialog";
import { TypeToConfirmDialog } from "./type-to-confirm-dialog";

vi.mock("next/link", () => ({
    default: ({ href, children, ...props }: React.ComponentProps<"a">) => (
        <a href={href} {...props}>
            {children}
        </a>
    ),
}));

/** Opens the dialog from a real trigger so focus return can be checked. */
function Harness({
    children,
}: {
    children: (props: {
        open: boolean;
        onOpenChange: (open: boolean) => void;
    }) => React.ReactNode;
}) {
    const [open, setOpen] = React.useState(false);
    return (
        <>
            <button type="button" onClick={() => setOpen(true)}>
                Open
            </button>
            {children({ open, onOpenChange: setOpen })}
        </>
    );
}

async function openWith(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: "Open" }));
    return screen
        .findByRole("alertdialog")
        .catch(() => screen.findByRole("dialog"));
}

function deferred() {
    let resolve!: () => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<void>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
}

const common = {
    tone: "danger" as const,
    title: "Delete role?",
    description: "Admins with this role will lose its permissions.",
    confirmLabel: "Delete role",
};

describe("ConfirmDialog", () => {
    // covers: AC-23, AC-24

    const renderConfirm = (onConfirm: () => Promise<void>) =>
        render(
            <Harness>
                {props => (
                    <ConfirmDialog
                        {...props}
                        {...common}
                        onConfirm={onConfirm}
                    />
                )}
            </Harness>,
        );

    it("opens as an alert dialog named by its title, with focus on Cancel", async () => {
        const user = userEvent.setup();
        renderConfirm(vi.fn());

        const dialog = await openWith(user);

        expect(dialog).toHaveAccessibleName("Delete role?");
        await waitFor(() =>
            expect(
                screen.getByRole("button", { name: "Cancel" }),
            ).toHaveFocus(),
        );
    });

    it("keeps Tab inside the dialog", async () => {
        const user = userEvent.setup();
        renderConfirm(vi.fn());
        const dialog = await openWith(user);
        await waitFor(() =>
            expect(
                screen.getByRole("button", { name: "Cancel" }),
            ).toHaveFocus(),
        );

        for (let i = 0; i < 5; i += 1) {
            await user.tab();
            await waitFor(() =>
                expect(dialog).toContainElement(
                    document.activeElement as HTMLElement,
                ),
            );
        }
    });

    it("closes on Escape and returns focus to the trigger", async () => {
        const user = userEvent.setup();
        renderConfirm(vi.fn());
        await openWith(user);

        await user.keyboard("{Escape}");

        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
        await waitFor(() =>
            expect(screen.getByRole("button", { name: "Open" })).toHaveFocus(),
        );
    });

    it("locks while pending, then closes itself when onConfirm resolves", async () => {
        const user = userEvent.setup();
        const action = deferred();
        const onConfirm = vi.fn(() => action.promise);
        renderConfirm(onConfirm);
        await openWith(user);

        await user.click(screen.getByRole("button", { name: "Delete role" }));

        expect(
            screen.getByRole("button", { name: "Delete role" }),
        ).toHaveAttribute("aria-busy", "true");
        expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Close" })).toBeDisabled();

        await user.keyboard("{Escape}");
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();

        action.resolve();
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it("stays open and returns to idle when onConfirm rejects", async () => {
        const user = userEvent.setup();
        const action = deferred();
        renderConfirm(() => action.promise);
        await openWith(user);

        await user.click(screen.getByRole("button", { name: "Delete role" }));
        action.reject(new Error("500"));

        await waitFor(() =>
            expect(
                screen.getByRole("button", { name: "Delete role" }),
            ).not.toHaveAttribute("aria-busy"),
        );
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
    });

    it("sends focus to returnFocusTo when the trigger is gone", async () => {
        const user = userEvent.setup();
        function Removable() {
            const [open, setOpen] = React.useState(false);
            const [showTrigger, setShowTrigger] = React.useState(true);
            const heading = React.useRef<HTMLHeadingElement>(null);
            return (
                <>
                    <h1 ref={heading} tabIndex={-1}>
                        Roles
                    </h1>
                    {showTrigger && (
                        <button type="button" onClick={() => setOpen(true)}>
                            Open
                        </button>
                    )}
                    <ConfirmDialog
                        open={open}
                        onOpenChange={setOpen}
                        {...common}
                        returnFocusTo={heading}
                        onConfirm={async () => setShowTrigger(false)}
                    />
                </>
            );
        }
        render(<Removable />);
        await openWith(user);

        await user.click(screen.getByRole("button", { name: "Delete role" }));

        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
        await waitFor(() =>
            expect(
                screen.getByRole("heading", { name: "Roles" }),
            ).toHaveFocus(),
        );
    });
});

describe("TypeToConfirmDialog", () => {
    // covers: AC-25

    const renderTyped = (onConfirm = vi.fn(async () => {})) => {
        render(
            <Harness>
                {props => (
                    <TypeToConfirmDialog
                        {...props}
                        {...common}
                        title="Delete organisation?"
                        confirmLabel="Delete organisation"
                        phrase="Bright Care Ltd"
                        onConfirm={onConfirm}
                    />
                )}
            </Harness>,
        );
        return onConfirm;
    };

    it("starts with focus in a plain input and the action disabled", async () => {
        const user = userEvent.setup();
        renderTyped();
        await openWith(user);

        const input = screen.getByRole("textbox", { name: /Bright Care Ltd/ });
        await waitFor(() => expect(input).toHaveFocus());
        expect(input).toHaveAttribute("autocomplete", "off");
        expect(input).toHaveAttribute("spellcheck", "false");
        expect(
            screen.getByRole("button", { name: "Delete organisation" }),
        ).toBeDisabled();
    });

    it("unlocks for the phrase ignoring case and extra spaces, and Enter submits", async () => {
        const user = userEvent.setup();
        const onConfirm = renderTyped();
        await openWith(user);
        const input = screen.getByRole("textbox", { name: /Bright Care Ltd/ });

        await user.type(input, "  bright   CARE ltd ");
        expect(
            screen.getByRole("button", { name: "Delete organisation" }),
        ).toBeEnabled();
        await user.keyboard("{Enter}");

        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it("does not submit on Enter while the phrase does not match", async () => {
        const user = userEvent.setup();
        const onConfirm = renderTyped();
        await openWith(user);

        await user.type(
            screen.getByRole("textbox", { name: /Bright Care Ltd/ }),
            "Bright Care{Enter}",
        );

        expect(onConfirm).not.toHaveBeenCalled();
    });

    it("clears what was typed when closed and reopened", async () => {
        const user = userEvent.setup();
        renderTyped();
        await openWith(user);
        await user.type(
            screen.getByRole("textbox", { name: /Bright Care Ltd/ }),
            "Bright",
        );
        await user.click(screen.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );

        await openWith(user);

        expect(
            screen.getByRole("textbox", { name: /Bright Care Ltd/ }),
        ).toHaveValue("");
    });
});

describe("ReasonDialog", () => {
    // covers: AC-26

    const renderReason = (
        onConfirm = vi.fn<(reason: string) => Promise<void>>(async () => {}),
    ) => {
        render(
            <Harness>
                {props => (
                    <ReasonDialog
                        {...props}
                        {...common}
                        tone="warning"
                        title="Reject application?"
                        confirmLabel="Reject"
                        reasonLabel="Reason for rejection"
                        min={10}
                        max={50}
                        onConfirm={onConfirm}
                    />
                )}
            </Harness>,
        );
        return onConfirm;
    };
    const textarea = () =>
        screen.getByRole("textbox", { name: "Reason for rejection" });
    const reject = () => screen.getByRole("button", { name: "Reject" });

    it("starts with focus in the textarea and the action disabled", async () => {
        const user = userEvent.setup();
        renderReason();
        await openWith(user);

        await waitFor(() => expect(textarea()).toHaveFocus());
        expect(reject()).toBeDisabled();
        expect(textarea()).toHaveAttribute("aria-required", "true");
    });

    it("counts trimmed characters and keeps the min hint until reached", async () => {
        const user = userEvent.setup();
        renderReason();
        await openWith(user);

        await user.type(textarea(), "   123456789   ");

        expect(screen.getByText("9 / 50")).toBeInTheDocument();
        expect(textarea()).toHaveAccessibleDescription(
            "At least 10 characters",
        );
        expect(reject()).toBeDisabled();
        expect(screen.getByRole("status")).toHaveTextContent(
            "At least 10 characters",
        );

        await user.type(textarea(), "0");

        expect(reject()).toBeEnabled();
        expect(screen.getByRole("status")).toHaveTextContent(
            "Minimum length reached",
        );
    });

    it("cuts pasted text to the max", async () => {
        const user = userEvent.setup();
        renderReason();
        await openWith(user);

        await user.click(textarea());
        await user.paste("x".repeat(80));

        expect(textarea()).toHaveValue("x".repeat(50));
        expect(screen.getByText("50 / 50")).toBeInTheDocument();
    });

    it("counts an emoji as one character", async () => {
        const user = userEvent.setup();
        renderReason();
        await openWith(user);

        await user.click(textarea());
        await user.paste("👍👍");

        expect(screen.getByText("2 / 50")).toBeInTheDocument();
    });

    it("passes the trimmed reason to onConfirm", async () => {
        const user = userEvent.setup();
        const onConfirm = renderReason();
        await openWith(user);

        await user.type(textarea(), "  Documents are blurry  ");
        await user.click(reject());

        expect(onConfirm).toHaveBeenCalledWith("Documents are blurry");
    });

    it("closes on an outside click while idle", async () => {
        const user = userEvent.setup();
        renderReason();
        await openWith(user);

        await user.click(document.body);

        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
    });

    it("ignores Escape while the action is pending", async () => {
        const user = userEvent.setup();
        let finish!: () => void;
        renderReason(
            vi.fn(() => new Promise<void>(resolve => (finish = resolve))),
        );
        await openWith(user);

        await user.type(textarea(), "Documents are blurry");
        await user.click(reject());
        await user.keyboard("{Escape}");

        expect(screen.getByRole("dialog")).toBeInTheDocument();
        finish();
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
    });
});

describe("BlockingDialog", () => {
    // covers: AC-27

    it("focuses Close first and has no destructive button or X", async () => {
        const user = userEvent.setup();
        render(
            <Harness>
                {props => (
                    <BlockingDialog
                        {...props}
                        title="Role is in use"
                        description="Reassign its 4 admins first."
                        nextStep={{
                            label: "Reassign admins",
                            href: "/admins?role=r1",
                        }}
                    />
                )}
            </Harness>,
        );
        const dialog = await openWith(user);

        await waitFor(() =>
            expect(screen.getByRole("button", { name: "Close" })).toHaveFocus(),
        );
        expect(within(dialog).getAllByRole("button")).toHaveLength(1);
        expect(
            screen.getByRole("link", { name: "Reassign admins" }),
        ).toHaveAttribute("href", "/admins?role=r1");
    });

    it("closes when the next step link is followed", async () => {
        const user = userEvent.setup();
        const onOpenChange = vi.fn();
        render(
            <BlockingDialog
                open
                onOpenChange={onOpenChange}
                title="Role is in use"
                description="Reassign its admins first."
                nextStep={{ label: "Reassign admins", href: "/admins" }}
            />,
        );

        await user.click(
            await screen.findByRole("link", { name: "Reassign admins" }),
        );

        expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it("shows the ban sign by default and a given icon in its place", async () => {
        const { rerender } = render(
            <BlockingDialog
                open
                onOpenChange={vi.fn()}
                title="Cannot delete"
                description="It is in use."
            />,
        );
        const dialog = await screen.findByRole("alertdialog");
        expect(dialog.querySelector("svg.lucide-ban")).not.toBeNull();

        rerender(
            <BlockingDialog
                open
                onOpenChange={vi.fn()}
                title="Cannot delete"
                description="It is in use."
                icon={Trash2Icon}
            />,
        );

        expect(dialog.querySelector("svg.lucide-ban")).toBeNull();
        expect(
            dialog.querySelector("svg[class*='lucide-trash']"),
        ).not.toBeNull();
    });

    it("closes with the single Close button when there is no next step", async () => {
        const user = userEvent.setup();
        render(
            <Harness>
                {props => (
                    <BlockingDialog
                        {...props}
                        title="Cannot delete"
                        description="It is in use."
                    />
                )}
            </Harness>,
        );
        await openWith(user);

        await user.click(screen.getByRole("button", { name: "Close" }));

        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
    });
});
