"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/** The accessibility attributes a field's control must carry. */
export type ControlA11yProps = {
    id: string;
    "aria-describedby"?: string;
    "aria-invalid"?: true;
    "aria-required"?: true;
};

type FieldShellProps = {
    label: string;
    hint?: string;
    error?: string;
    required?: boolean;
    className?: string;
    /** Sits at the right of the hint row, for example a "12 / 500" counter. */
    aside?: React.ReactNode;
    /**
     * Keeps the label for screen readers only, for rows under visible column
     * headers (the deductible entries). Hint and error still show.
     */
    labelHidden?: boolean;
    /** Receives the ids and aria attributes to spread on the control. */
    children: (
        control: ControlA11yProps,
        parts: { labelId: string },
    ) => React.ReactNode;
};

/**
 * Label above, control, then hint and error in normal flow below. Ids come
 * from useId, never from the field name, so two forms on one page never
 * collide.
 */
function FieldShell({
    label,
    hint,
    error,
    required,
    className,
    aside,
    labelHidden = false,
    children,
}: FieldShellProps) {
    const id = React.useId();
    const labelId = `${id}-label`;
    const hintId = `${id}-hint`;
    const errorId = `${id}-error`;

    const describedBy =
        [hint && hintId, error && errorId].filter(Boolean).join(" ") ||
        undefined;

    return (
        <div
            data-slot="field"
            className={cn("flex flex-col gap-1.5", className)}
        >
            <label
                id={labelId}
                htmlFor={id}
                className={cn(
                    "text-foreground w-fit text-sm font-medium",
                    labelHidden && "sr-only",
                )}
            >
                {label}
                {required && <RequiredMarker />}
            </label>
            {children(
                {
                    id,
                    "aria-describedby": describedBy,
                    "aria-invalid": error ? true : undefined,
                    "aria-required": required ? true : undefined,
                },
                { labelId },
            )}
            <FieldMessages
                hint={hint}
                hintId={hintId}
                error={error}
                errorId={errorId}
                aside={aside}
            />
        </div>
    );
}

function RequiredMarker() {
    // Screen readers get "required" from aria-required on the control.
    return (
        <span aria-hidden="true" className="text-danger ml-0.5">
            *
        </span>
    );
}

function FieldMessages({
    hint,
    hintId,
    error,
    errorId,
    aside,
}: {
    hint?: string;
    hintId: string;
    error?: string;
    errorId: string;
    aside?: React.ReactNode;
}) {
    const hintText = hint && (
        <p id={hintId} className="text-muted-foreground text-sm">
            {hint}
        </p>
    );
    return (
        <>
            {aside ? (
                <div className="flex items-start justify-between gap-3">
                    {hintText || <span />}
                    <span className="text-muted-foreground shrink-0 text-sm tabular-nums">
                        {aside}
                    </span>
                </div>
            ) : (
                hintText
            )}
            {error && (
                <p id={errorId} className="text-danger text-sm">
                    {error}
                </p>
            )}
        </>
    );
}

export { FieldShell, FieldMessages, RequiredMarker };
