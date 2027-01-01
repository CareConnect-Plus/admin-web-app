"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import type { ClashAnswer } from "@/hooks/useClash";

import { ActionDialogFooter, ActionDialogShell } from "./action-dialog";

const SAVE_TEXT =
    "It was saved by someone else after you opened it. Reload to see their changes, which clears what you typed. Saving anyway replaces their changes with yours.";
const RELOAD_TEXT =
    "It changed after you opened it, so your version can no longer be saved. Reload to see the record as it is now. This clears what you typed.";

/**
 * Someone else saved this record after the form opened (spec 0031 AC-22, spec
 * 0029 AC-13). Pair it with `useClash` (`hooks/useClash.ts`). Not drawn in the
 * Figma. Closing it goes back to the form with nothing saved.
 */
export function ClashDialog({
    open,
    canSave,
    onAnswer,
    saveText = SAVE_TEXT,
    reloadText = RELOAD_TEXT,
}: {
    open: boolean;
    canSave: boolean;
    onAnswer: (answer: ClashAnswer) => void;
    /** What Reload and Save anyway do, when this form does it differently. */
    saveText?: string;
    /** Why only Reload is offered. */
    reloadText?: string;
}) {
    const reloadRef = React.useRef<HTMLButtonElement>(null);
    return (
        <ActionDialogShell
            kind="alert"
            open={open}
            onOpenChange={next => !next && onAnswer("cancel")}
            tone="warning"
            title="Someone else changed this record"
            description={canSave ? saveText : reloadText}
            pending={false}
            initialFocus={reloadRef}
            finalFocus={() => true}
        >
            <ActionDialogFooter>
                <Button
                    ref={reloadRef}
                    variant={canSave ? "secondary" : "primary"}
                    onClick={() => onAnswer("reload")}
                >
                    Reload
                </Button>
                {canSave && (
                    <Button onClick={() => onAnswer("save")}>
                        Save anyway
                    </Button>
                )}
            </ActionDialogFooter>
        </ActionDialogShell>
    );
}
