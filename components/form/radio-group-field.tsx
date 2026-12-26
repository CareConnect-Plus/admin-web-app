"use client";

import * as React from "react";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

import { FieldShell } from "./field-shell";
import type { SelectOption } from "./select-field";
import { visibleError, type HelperFieldProps } from "./types";

type RadioGroupFieldProps = HelperFieldProps<string | null> & {
    options: readonly SelectOption[];
    orientation?: "vertical" | "horizontal";
    /** Lays the options in a two column grid, as in Schedule Review. */
    columns?: 1 | 2;
    disabled?: boolean;
};

/** Marks the field touched once focus leaves the whole group. */
export function blurOutside(onLeave: () => void) {
    return (event: React.FocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onLeave();
    };
}

/**
 * A labelled radio group wired to Formik. The group is one tab stop; arrow
 * keys move and select. Touched is set when focus leaves the group.
 */
function RadioGroupField({
    field,
    meta,
    helpers,
    label,
    hint,
    required,
    className,
    options,
    orientation = "vertical",
    columns = 1,
    disabled,
}: RadioGroupFieldProps) {
    const error = visibleError(meta);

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
                    className={cn(
                        orientation === "horizontal" &&
                            "flex-row flex-wrap gap-x-6",
                        columns === 2 && "grid grid-cols-2 gap-x-6 gap-y-5",
                    )}
                >
                    {options.map(option => (
                        <label
                            key={option.value}
                            className="text-foreground has-data-disabled:text-muted-foreground flex w-fit items-center gap-2 text-sm has-data-disabled:cursor-not-allowed"
                        >
                            <RadioGroupItem
                                value={option.value}
                                disabled={option.disabled}
                            />
                            {option.label}
                        </label>
                    ))}
                </RadioGroup>
            )}
        </FieldShell>
    );
}

export { RadioGroupField };
export type { RadioGroupFieldProps };
