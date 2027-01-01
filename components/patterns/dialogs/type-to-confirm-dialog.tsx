"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
    ActionDialogFooter,
    ActionDialogShell,
    confirmVariant,
    useDialogAction,
    type ActionDialogProps,
} from "./action-dialog";

type TypeToConfirmDialogProps = ActionDialogProps & {
    /** What the admin must type, for example the account's id or "DELETE". */
    phrase: string;
};

/** Trim the ends, collapse inner spaces, ignore case. */
function normalise(value: string) {
    return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Whether `typed` is the phrase, for a dialog that asks for more than that. */
function matchesPhrase(typed: string, phrase: string) {
    return normalise(typed) === normalise(phrase);
}

/**
 * For the riskiest actions. The admin types the phrase before the action
 * unlocks. Focus starts in the input; Enter submits once it matches.
 */
function TypeToConfirmDialog({
    open,
    onOpenChange,
    tone,
    title,
    description,
    confirmLabel,
    onConfirm,
    returnFocusTo,
    phrase,
}: TypeToConfirmDialogProps) {
    const inputRef = React.useRef<HTMLInputElement>(null);
    const inputId = React.useId();
    const [typed, setTyped] = React.useState("");
    const { pending, run, handleOpenChange, finalFocus } = useDialogAction({
        open,
        onOpenChange: next => {
            if (!next) setTyped("");
            onOpenChange(next);
        },
        returnFocusTo,
    });

    const matches = matchesPhrase(typed, phrase);

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (!matches || pending) return;
        void run(onConfirm);
    };

    return (
        <ActionDialogShell
            kind="alert"
            open={open}
            onOpenChange={handleOpenChange}
            tone={tone}
            title={title}
            description={description}
            pending={pending}
            initialFocus={inputRef}
            finalFocus={finalFocus}
            wide
        >
            <form noValidate onSubmit={submit} className="flex flex-col gap-5">
                <div className="flex flex-col gap-1.5">
                    <label
                        htmlFor={inputId}
                        className="text-foreground text-sm font-medium"
                    >
                        Type{" "}
                        <code className="bg-muted text-foreground border-border rounded-sm border px-1.5 py-0.5 font-mono text-xs break-all">
                            {phrase}
                        </code>{" "}
                        to confirm
                    </label>
                    <Input
                        ref={inputRef}
                        id={inputId}
                        value={typed}
                        onChange={event => setTyped(event.target.value)}
                        autoComplete="off"
                        spellCheck={false}
                        autoCapitalize="off"
                        readOnly={pending}
                    />
                </div>
                <ActionDialogFooter>
                    <Button
                        type="button"
                        variant="secondary"
                        disabled={pending}
                        onClick={() => handleOpenChange(false)}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant={confirmVariant(tone)}
                        disabled={!matches}
                        loading={pending}
                    >
                        {confirmLabel}
                    </Button>
                </ActionDialogFooter>
            </form>
        </ActionDialogShell>
    );
}

export { matchesPhrase, TypeToConfirmDialog };
export type { TypeToConfirmDialogProps };
