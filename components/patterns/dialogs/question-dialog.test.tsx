import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { useQuestion, type QuestionAnswer } from "@/hooks/useQuestion";

import { QuestionDialog } from "./question-dialog";

// covers: spec 0026 AC-6, AC-7 and AC-13 (the question dialog)

function Asker({
    onAnswer,
    cancelLabel,
}: {
    onAnswer: (answer: QuestionAnswer) => void;
    cancelLabel?: string;
}) {
    const question = useQuestion();
    return (
        <>
            <button
                onClick={async () =>
                    onAnswer(
                        await question.ask({
                            title: "Send it?",
                            text: "It cannot be undone.",
                            confirmLabel: "Send",
                            cancelLabel,
                        }),
                    )
                }
            >
                Ask
            </button>
            <QuestionDialog {...question.dialog} />
        </>
    );
}

async function open(cancelLabel?: string) {
    const onAnswer = vi.fn();
    const user = userEvent.setup();
    render(<Asker onAnswer={onAnswer} cancelLabel={cancelLabel} />);
    await user.click(screen.getByRole("button", { name: "Ask" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Send it?" });
    return { user, onAnswer, dialog };
}

describe("QuestionDialog", () => {
    it("is described by its text, with focus on the button that does not go on", async () => {
        const { dialog, onAnswer } = await open("Close the form");
        expect(dialog).toHaveAccessibleDescription("It cannot be undone.");
        await waitFor(() =>
            expect(
                screen.getByRole("button", { name: "Close the form" }),
            ).toHaveFocus(),
        );
        expect(onAnswer).not.toHaveBeenCalled();
    });

    it.each([
        ["Send", "confirm"],
        ["Cancel", "cancel"],
        ["Close", "closed"],
    ])("answers %s with %s, once, and closes", async (name, expected) => {
        const { user, onAnswer } = await open();
        await user.click(screen.getByRole("button", { name }));
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
        expect(onAnswer.mock.calls).toEqual([[expected]]);
    });

    it("tells Escape apart from Cancel, and gives focus back", async () => {
        const { user, onAnswer } = await open();
        await user.keyboard("{Escape}");
        await waitFor(() => expect(onAnswer).toHaveBeenCalledWith("closed"));
        await waitFor(() =>
            expect(screen.getByRole("button", { name: "Ask" })).toHaveFocus(),
        );
    });

    it("can ask again after an answer", async () => {
        const { user, onAnswer } = await open();
        await user.click(screen.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
        await user.click(screen.getByRole("button", { name: "Ask" }));
        await user.click(await screen.findByRole("button", { name: "Send" }));
        await waitFor(() =>
            expect(onAnswer.mock.calls).toEqual([["cancel"], ["confirm"]]),
        );
    });
});
