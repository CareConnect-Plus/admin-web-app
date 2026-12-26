"use client";

import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

import { FieldShell } from "./field-shell";
import { blurOutside } from "./radio-group-field";
import type { SelectOption } from "./select-field";
import { visibleError, type HelperFieldProps } from "./types";

export type CheckboxCardOption = SelectOption & { description?: string };

type CheckboxCardGroupFieldProps = HelperFieldProps<string[]> & {
    options: readonly CheckboxCardOption[];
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
 * Several bordered cards, each a checkbox with a title and a description,
 * filling one array value: the NDPR Report Scope cards. The whole card
 * toggles; the value keeps the options' order. The card shows the focus
 * outline when its checkbox has keyboard focus. Touched is set when focus
 * leaves the group.
 */
function CheckboxCardGroupField({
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
}: CheckboxCardGroupFieldProps) {
    const error = visibleError(meta);
    const baseId = React.useId();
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
                    role="group"
                    aria-labelledby={labelId}
                    aria-describedby={describedBy}
                    onBlur={blurOutside(() => void helpers.setTouched(true))}
                    className={cn("grid gap-4", columnClass[columns])}
                >
                    {options.map((option, index) => {
                        const descriptionId = option.description
                            ? `${baseId}-${index}-description`
                            : undefined;
                        return (
                            <label
                                key={option.value}
                                className={cn(
                                    "border-border flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
                                    "hover:border-input",
                                    "outline-ring has-[[role=checkbox]:focus-visible]:outline-2 has-[[role=checkbox]:focus-visible]:outline-offset-2 has-[[role=checkbox]:focus-visible]:outline-solid",
                                    error && "border-danger",
                                    "has-data-disabled:bg-muted has-data-disabled:hover:border-border has-data-disabled:cursor-not-allowed",
                                )}
                            >
                                <Checkbox
                                    name={field.name}
                                    value={option.value}
                                    checked={selected.includes(option.value)}
                                    disabled={disabled || option.disabled}
                                    aria-invalid={error ? true : undefined}
                                    aria-describedby={descriptionId}
                                    onCheckedChange={checked =>
                                        toggle(option.value, checked)
                                    }
                                    // The card draws the outline.
                                    className="mt-0.5 focus-visible:outline-none"
                                />
                                <span className="flex min-w-0 flex-1 flex-col gap-1">
                                    <span className="text-foreground text-sm font-medium wrap-break-word">
                                        {option.label}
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
                </div>
            )}
        </FieldShell>
    );
}

export { CheckboxCardGroupField };
export type { CheckboxCardGroupFieldProps };
