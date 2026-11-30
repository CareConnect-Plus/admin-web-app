"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import {
    ActionDialogFooter,
    ActionDialogShell,
    confirmVariant,
    useDialogAction,
    type ActionDialogProps,
} from "./action-dialog";

type ReasonDialogProps = Omit<ActionDialogProps, "onConfirm"> & {
    /** Fewest characters after trimming (may be 0). From the FRD limits. */
    min: number;
    /** Most characters after trimming. Longer input, and paste, is cut. */
    max: number;
    /** The textarea's visible label, for example "Reason for rejection". */
    reasonLabel: string;
    /** Receives the trimmed reason. Same resolve or reject contract. */
    onConfirm: (reason: string) => Promise<void>;
};

/** Characters, not UTF-16 units, so an emoji counts as one. */
function lengthOf(text: string) {
    return Array.from(text.trim()).length;
}

/** Cuts the text so its trimmed length is at most `max`. */
function clamp(text: string, max: number) {
    if (lengthOf(text) <= max) return text;
    return Array.from(text.trimStart()).slice(0, max).join("");
}

/**
 * Asks for a written reason (reject, suspend, override). Focus starts in the
 * textarea. A counter shows "12 / 500". Under `min`, the action stays
 * disabled and a hint says how many characters are needed.
 */
function ReasonDialog({
    open,
    onOpenChange,
    tone,
    title,
    description,
    confirmLabel,
    onConfirm,
    returnFocusTo,
    min,
    max,
    reasonLabel,
}: ReasonDialogProps) {
    const textareaRef = React.useRef<HTMLTextAreaElement>(null);
    const id = React.useId();
    const hintId = `${id}-hint`;
    const [reason, setReason] = React.useState("");
    const { pending, run, handleOpenChange, finalFocus } = useDialogAction({
        open,
        onOpenChange: next => {
            if (!next) setReason("");
            onOpenChange(next);
        },
        returnFocusTo,
    });

    const length = lengthOf(reason);
    const underMin = length < min;
    // Changes only when the hint appears or clears, so it is announced
    // once each way. The counter itself is not live.
    const announcement =
        min === 0
            ? ""
            : underMin
              ? `At least ${min} characters`
              : "Minimum length reached";

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (underMin || pending) return;
        void run(() => onConfirm(reason.trim()));
    };

    return (
        <ActionDialogShell
            kind="dialog"
            open={open}
            onOpenChange={handleOpenChange}
            tone={tone}
            title={title}
            description={description}
            pending={pending}
            initialFocus={textareaRef}
            finalFocus={finalFocus}
            wide
        >
            <form noValidate onSubmit={submit} className="flex flex-col gap-5">
                <div className="flex flex-col gap-1.5">
                    <label
                        htmlFor={id}
                        className="text-foreground w-fit text-sm font-medium"
                    >
                        {reasonLabel}
                    </label>
                    <Textarea
                        ref={textareaRef}
                        id={id}
                        value={reason}
                        onChange={event =>
                            setReason(clamp(event.target.value, max))
                        }
                        aria-describedby={underMin ? hintId : undefined}
                        aria-required={min > 0 || undefined}
                        readOnly={pending}
                        rows={4}
                    />
                    <div className="flex items-start justify-between gap-3 text-sm">
                        <p id={hintId} className="text-muted-foreground">
                            {underMin ? `At least ${min} characters` : ""}
                        </p>
                        <p className="text-muted-foreground shrink-0 tabular-nums">
                            {length} / {max}
                        </p>
                    </div>
                    <span role="status" className="sr-only">
                        {announcement}
                    </span>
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
                        disabled={underMin}
                        loading={pending}
                    >
                        {confirmLabel}
                    </Button>
                </ActionDialogFooter>
            </form>
        </ActionDialogShell>
    );
}

export { ReasonDialog };
export type { ReasonDialogProps };
