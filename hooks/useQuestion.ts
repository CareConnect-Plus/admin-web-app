"use client";

import * as React from "react";

export type Question = {
    title: string;
    /** May hold a list. It is read out as the dialog's description. */
    text: React.ReactNode;
    /** The button that goes on. */
    confirmLabel: string;
    /** The button that does not. "Cancel" unless given. */
    cancelLabel?: string;
};

/** `closed`: Escape or the close button, which always goes back to the form. */
export type QuestionAnswer = "confirm" | "cancel" | "closed";

type State = {
    open: boolean;
    /** Kept while the dialog closes, so its words do not vanish first. */
    question: Question | null;
    resolve: (answer: QuestionAnswer) => void;
};

/**
 * Asks something in the middle of a save, in a `QuestionDialog`. Use it where
 * the question depends on what a check just found; `ConfirmDialog` suits a
 * button that always asks the same thing.
 */
export function useQuestion() {
    const [state, setState] = React.useState<State>({
        open: false,
        question: null,
        resolve: () => {},
    });
    return {
        ask: (question: Question) =>
            new Promise<QuestionAnswer>(resolve => {
                setState({ open: true, question, resolve });
            }),
        dialog: {
            open: state.open,
            question: state.question,
            onAnswer: (answer: QuestionAnswer) => {
                setState(current => ({ ...current, open: false }));
                state.resolve(answer);
            },
        },
    };
}
