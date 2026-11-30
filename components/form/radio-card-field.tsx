"use client";

import * as React from "react";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

import { FieldShell } from "./field-shell";
import { blurOutside } from "./radio-group-field";
import type { SelectOption } from "./select-field";
import { visibleError, type HelperFieldProps } from "./types";

export type RadioCardOption = SelectOption & {
    description?: string;
    /** Usually a `<Badge>`, for example "Recommended". */
    badge?: React.ReactNode;
};

type RadioCardFieldProps = HelperFieldProps<string | null> & {
    options: readonly RadioCardOption[];
    /** Cards per row. Default 1 (stacked). */
    columns?: 1 | 2 | 3;
    disabled?: boolean;
};

const columnClass = {
    1: "grid-cols-1",
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-3",
} as const;

/**
 * The bordered radio cards from Session Details: a radio group where each
 * option is a card with a title, optional description and badge. The whole
 * card selects; the checked card gets the `primary` border and `brand-tint`
 * fill, and shows the focus outline on keyboard focus.
 */
function RadioCardField({
    field,
    meta,
    helpers,
    label,
    hint,
    required,
    className,
    options,
    columns = 1,
    disabled,
}: RadioCardFieldProps) {
    const error = visibleError(meta);
    const baseId = React.useId();

    return (
        <FieldShell
            label={label}
            hint={hint}
            error={error}
            required={required}
            className={className}
        >
            {({ id, ...a11y }, { labelId }) => (
                <RadioGroup
                    {...a11y}
                    id={id}
                    aria-labelledby={labelId}
                    name={field.name}
                    value={field.value ?? null}
                    disabled={disabled}
                    onValueChange={next =>
                        void helpers.setValue(next as string)
                    }
                    onBlur={blurOutside(() => void helpers.setTouched(true))}
                    className={cn("grid gap-3", columnClass[columns])}
                >
                    {options.map((option, index) => {
                        const descriptionId = option.description
                            ? `${baseId}-${index}-description`
                            : undefined;
                        return (
                            <label
                                key={option.value}
                                className={cn(
                                    "border-border bg-background flex cursor-pointer items-start gap-3 rounded-xl border p-4 shadow-xs transition-colors",
                                    "hover:border-input",
                                    "has-data-checked:border-primary has-data-checked:bg-brand-tint",
                                    "outline-ring has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-solid",
                                    error &&
                                        "not-has-data-checked:border-danger",
                                    "has-data-disabled:bg-muted has-data-disabled:hover:border-border has-data-disabled:cursor-not-allowed",
                                )}
                            >
                                <RadioGroupItem
                                    value={option.value}
                                    disabled={option.disabled}
                                    aria-describedby={descriptionId}
                                    // The card draws the outline.
                                    className="mt-0.5 focus-visible:outline-none"
                                />
                                <span className="flex min-w-0 flex-1 flex-col gap-1">
                                    <span className="flex flex-wrap items-center gap-2">
                                        <span className="text-foreground text-sm font-medium wrap-break-word">
                                            {option.label}
                                        </span>
                                        {option.badge}
                                    </span>
                                    {option.description && (
                                        <span
                                            id={descriptionId}
                                            className="text-muted-foreground text-sm"
                                        >
                                            {option.description}
                                        </span>
                                    )}
                                </span>
                            </label>
                        );
                    })}
                </RadioGroup>
            )}
        </FieldShell>
    );
}

export { RadioCardField };
export type { RadioCardFieldProps };
