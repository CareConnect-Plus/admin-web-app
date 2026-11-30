"use client";

import * as React from "react";

import { Textarea } from "@/components/ui/textarea";

import { FieldShell } from "./field-shell";
import { visibleError, type BaseFieldProps } from "./types";

type TextareaFieldProps = BaseFieldProps<string> & {
    placeholder?: string;
    rows?: number;
    disabled?: boolean;
    /** Most characters (not UTF-16 units). Longer input, and paste, is cut. */
    maxLength?: number;
    /** Shows "12 / 500" under the box. Needs `maxLength`. */
    showCounter?: boolean;
};

const lengthOf = (text: string) => Array.from(text).length;

/** A labelled multi line input wired to Formik, with an optional counter. */
function TextareaField({
    field,
    meta,
    label,
    hint,
    required,
    className,
    maxLength,
    showCounter,
    rows = 4,
    ...textareaProps
}: TextareaFieldProps) {
    const error = visibleError(meta);
    const value = field.value ?? "";

    const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
        const next = event.target.value;
        if (maxLength === undefined || lengthOf(next) <= maxLength) {
            field.onChange(event);
            return;
        }
        field.onChange({
            target: {
                name: field.name,
                value: Array.from(next).slice(0, maxLength).join(""),
            },
        } as React.ChangeEvent<HTMLTextAreaElement>);
    };

    return (
        <FieldShell
            label={label}
            hint={hint}
            error={error}
            required={required}
            className={className}
            aside={
                showCounter && maxLength !== undefined
                    ? `${lengthOf(value)} / ${maxLength}`
                    : undefined
            }
        >
            {a11y => (
                <Textarea
                    {...field}
                    {...textareaProps}
                    {...a11y}
                    rows={rows}
                    value={value}
                    onChange={handleChange}
                />
            )}
        </FieldShell>
    );
}

export { TextareaField };
export type { TextareaFieldProps };
