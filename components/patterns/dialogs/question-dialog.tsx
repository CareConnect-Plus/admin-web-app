"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import type { Question, QuestionAnswer } from "@/hooks/useQuestion";

import { ActionDialogFooter, ActionDialogShell } from "./action-dialog";

/**
 * A question in the middle of a save (spec 0026 AC-6, AC-7 and AC-13). Pair it
 * with `useQuestion` (`hooks/useQuestion.ts`). Not drawn in the Figma. Focus
 * starts on the button that does not go on.
 */
export function QuestionDialog({
    open,
    question,
    onAnswer,
}: {
    open: boolean;
    question: Question | null;
    onAnswer: (answer: QuestionAnswer) => void;
}) {
    const cancelRef = React.useRef<HTMLButtonElement>(null);
    return (
        <ActionDialogShell
            kind="alert"
            open={open}
            onOpenChange={next => !next && onAnswer("closed")}
            tone="warning"
            title={question?.title ?? ""}
            description={question?.text}
            pending={false}
            initialFocus={cancelRef}
            finalFocus={() => true}
        >
            <ActionDialogFooter>
                <Button
                    ref={cancelRef}
                    variant="secondary"
                    onClick={() => onAnswer("cancel")}
                >
                    {question?.cancelLabel ?? "Cancel"}
                </Button>
                <Button onClick={() => onAnswer("confirm")}>
                    {question?.confirmLabel}
                </Button>
            </ActionDialogFooter>
        </ActionDialogShell>
    );
}
