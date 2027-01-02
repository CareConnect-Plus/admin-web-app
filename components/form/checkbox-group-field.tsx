"use client";

import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

import { FieldShell } from "./field-shell";
import { blurOutside } from "./radio-group-field";
import type { SelectOption } from "./select-field";
import { visibleError, type HelperFieldProps } from "./types";

type CheckboxGroupFieldProps = HelperFieldProps<string[]> & {
    options: readonly SelectOption[];
    /** Checkboxes per row. Default 1 (stacked). */
    columns?: 1 | 2 | 3 | 4;
    /** "lg" is the roomier Figma dialog list: 18px boxes, 50px rows. */
    size?: "md" | "lg";
    disabled?: boolean;
};

/**
 * Several checkboxes that fill one array value, such as the staff types a
 * pay band applies to. The value keeps the options' order. Touched is set
 * when focus leaves the group.
 */
function CheckboxGroupField({
    field,
    meta,
    helpers,
    label,
    hint,
    required,
    className,
    options,
    columns = 1,
    size = "md",
    disabled,
}: CheckboxGroupFieldProps) {
    const error = visibleError(meta);
    const selected = field.value ?? [];

    const toggle = (value: string, checked: boolean) => {
        const next = options
            .map(option => option.value)
            .filter(v => (v === value ? checked : selected.includes(v)));
        void helpers.setValue(next);
    };

    return (
        <FieldShell
            label={label}
            hint={hint}
            error={error}
            required={required}
            className={className}
        >
            {({ id, "aria-describedby": describedBy }, { labelId }) => (
                <div
                    id={id}
                    aria-describedby={describedBy}
                    role="group"
                    aria-labelledby={labelId}
                    onBlur={blurOutside(() => void helpers.setTouched(true))}
                    className={cn(
                        "grid",
                        size === "md" && "gap-x-6 gap-y-4 pt-1",
                        columns === 2 && "sm:grid-cols-2",
                        columns === 3 && "sm:grid-cols-3",
                        columns === 4 && "sm:grid-cols-4",
                    )}
                >
                    {options.map(option => (
                        <label
                            key={option.value}
                            className={cn(
                                "text-foreground has-data-disabled:text-muted-foreground flex w-fit items-center gap-2 text-sm has-data-disabled:cursor-not-allowed",
                                size === "lg" &&
                                    "gap-3 py-4 pr-3 leading-4.5 font-medium",
                            )}
                        >
                            <Checkbox
                                className={cn(size === "lg" && "size-4.5")}
                                name={field.name}
                                value={option.value}
                                checked={selected.includes(option.value)}
                                disabled={disabled || option.disabled}
                                aria-invalid={error ? true : undefined}
                                onCheckedChange={checked =>
                                    toggle(option.value, checked)
                                }
                            />
                            {option.label}
                        </label>
                    ))}
                </div>
            )}
        </FieldShell>
    );
}

export { CheckboxGroupField };
export type { CheckboxGroupFieldProps };
