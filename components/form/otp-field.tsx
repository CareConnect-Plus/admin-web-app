"use client";

import * as React from "react";

import { Otp, OtpSlot } from "@/components/ui/otp";

import { FieldShell } from "./field-shell";
import { visibleError, type HelperFieldProps } from "./types";

type OtpFieldProps = HelperFieldProps<string> & {
    /** Number of digits. Defaults to 6. */
    length?: number;
    disabled?: boolean;
    /** Called with the full code once the last digit is entered or pasted. */
    onComplete?: (code: string) => void;
};

/**
 * A one time code, digits only. One paste fills every slot, the first slot
 * carries autocomplete="one-time-code", and phones show the number pad.
 *
 * Announced as one labelled group: the first slot takes the field label,
 * the rest say "Digit 2 of 6" and so on.
 */
function OtpField({
    field,
    meta,
    helpers,
    label,
    hint,
    required,
    className,
    length = 6,
    disabled,
    onComplete,
}: OtpFieldProps) {
    const error = visibleError(meta);

    const handleBlur = (event: React.FocusEvent<HTMLDivElement>) => {
        // Touched only when focus leaves the whole row, not between slots.
        const next = event.relatedTarget as Node | null;
        if (!next || !event.currentTarget.contains(next)) {
            void helpers.setTouched(true);
        }
    };

    return (
        <FieldShell
            label={label}
            hint={hint}
            error={error}
            required={required}
            className={className}
        >
            {({ id, ...a11y }, { labelId }) => (
                <Otp
                    id={id}
                    name={field.name}
                    length={length}
                    value={field.value ?? ""}
                    disabled={disabled}
                    required={required}
                    role="group"
                    aria-labelledby={labelId}
                    onValueChange={value => void helpers.setValue(value)}
                    onValueComplete={value => onComplete?.(value)}
                    onBlur={handleBlur}
                >
                    {Array.from({ length }, (_, index) => (
                        <OtpSlot
                            key={index}
                            {...a11y}
                            aria-label={
                                index === 0
                                    ? undefined
                                    : `Digit ${index + 1} of ${length}`
                            }
                        />
                    ))}
                </Otp>
            )}
        </FieldShell>
    );
}

export { OtpField };
export type { OtpFieldProps };
