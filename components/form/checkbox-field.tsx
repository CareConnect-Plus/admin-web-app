"use client";

import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

import { FieldMessages, RequiredMarker } from "./field-shell";
import { visibleError, type BaseFieldProps } from "./types";

type CheckboxFieldProps = Omit<BaseFieldProps<boolean>, "field"> & {
    /** formik.getFieldProps({ name, type: "checkbox" }) */
    field: BaseFieldProps<boolean>["field"];
    disabled?: boolean;
};

/**
 * A checkbox with its label beside it. Takes
 * `field={formik.getFieldProps({ name, type: "checkbox" })}`, so no helpers.
 * Base UI calls back with a boolean, so we hand Formik the minimal event
 * shape its handlers read (name, type, checked).
 */
function CheckboxField({
    field,
    meta,
    label,
    hint,
    required,
    disabled,
    className,
}: CheckboxFieldProps) {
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
            <label className="text-foreground has-data-disabled:text-muted-foreground flex w-fit items-center gap-2 text-sm has-data-disabled:cursor-not-allowed">
                <Checkbox
                    id={id}
                    name={field.name}
                    checked={Boolean(field.checked)}
                    disabled={disabled}
                    aria-describedby={describedBy}
                    aria-invalid={error ? true : undefined}
                    aria-required={required ? true : undefined}
                    onCheckedChange={checked =>
                        field.onChange({
                            target: {
                                name: field.name,
                                type: "checkbox",
                                checked,
                            },
                        } as unknown as React.ChangeEvent<HTMLInputElement>)
                    }
                    onBlur={() =>
                        field.onBlur({
                            target: { name: field.name },
                        } as unknown as React.FocusEvent<HTMLInputElement>)
                    }
                />
                <span>
                    {label}
                    {required && <RequiredMarker />}
                </span>
            </label>
            <FieldMessages
                hint={hint}
                hintId={hintId}
                error={error}
                errorId={errorId}
            />
        </div>
    );
}

export { CheckboxField };
export type { CheckboxFieldProps };
