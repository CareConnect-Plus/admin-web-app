"use client";

import * as React from "react";

import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { RequiredMarker } from "./field-shell";
import { visibleError, type HelperFieldProps } from "./types";

type SwitchFieldProps = HelperFieldProps<boolean> & {
    disabled?: boolean;
    /** Draws the bordered row from the Figma (Role Status). Default true. */
    bordered?: boolean;
};

/**
 * A setting that turns on or off at once, wired to Formik: label and hint on
 * the left, switch on the right. The whole row toggles it.
 */
function SwitchField({
    field,
    meta,
    helpers,
    label,
    hint,
    required,
    className,
    disabled,
    bordered = true,
}: SwitchFieldProps) {
    const id = React.useId();
    const hintId = `${id}-hint`;
    const errorId = `${id}-error`;
    const error = visibleError(meta);
    const describedBy =
        [hint && hintId, error && errorId].filter(Boolean).join(" ") ||
        undefined;

    return (
        <div
            data-slot="field"
            className={cn("flex flex-col gap-1.5", className)}
        >
            <label
                className={cn(
                    "flex items-center justify-between gap-4",
                    bordered && "border-border rounded-lg border p-4",
                    disabled ? "cursor-not-allowed" : "cursor-pointer",
                )}
            >
                <span className="flex min-w-0 flex-col gap-0.5">
                    <span
                        className={cn(
                            bordered
                                ? "text-base font-semibold"
                                : "text-sm font-medium",
                            disabled
                                ? "text-muted-foreground"
                                : "text-foreground",
                        )}
                    >
                        {label}
                        {required && <RequiredMarker />}
                    </span>
                    {hint && (
                        <span
                            id={hintId}
                            className="text-muted-foreground text-sm"
                        >
                            {hint}
                        </span>
                    )}
                </span>
                <Switch
                    id={id}
                    name={field.name}
                    checked={Boolean(field.value)}
                    disabled={disabled}
                    aria-describedby={describedBy}
                    aria-invalid={error ? true : undefined}
                    onCheckedChange={checked => void helpers.setValue(checked)}
                    onBlur={() => void helpers.setTouched(true)}
                />
            </label>
            {error && (
                <p id={errorId} className="text-danger text-sm">
                    {error}
                </p>
            )}
        </div>
    );
}

export { SwitchField };
export type { SwitchFieldProps };
