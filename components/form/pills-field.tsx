"use client";

import * as React from "react";
import { CircleCheckIcon, CircleIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { FieldShell } from "./field-shell";
import { blurOutside } from "./radio-group-field";
import type { SelectOption } from "./select-field";
import { visibleError, type HelperFieldProps } from "./types";

type CommonProps = {
    options: readonly SelectOption[];
    /** Keeps the label for screen readers, when the dialog title says it. */
    labelHidden?: boolean;
    /** Draws a box around the pills, and around `children` under them. */
    boxed?: boolean;
    children?: React.ReactNode;
};
type SingleProps = HelperFieldProps<string | null> &
    CommonProps & { multiple?: false };
type MultipleProps = HelperFieldProps<string[]> &
    CommonProps & { multiple: true };
type PillsFieldProps = SingleProps | MultipleProps;

/**
 * Round option buttons that wrap: pick one (Yes or No), or `multiple`, which
 * adds a tick circle to each. Several values keep the options' order. Native
 * inputs give the arrow keys and Space.
 */
function PillsField(props: PillsFieldProps) {
    const {
        meta,
        label,
        hint,
        required,
        className,
        options,
        labelHidden,
        boxed,
        children,
    } = props;
    const name = React.useId();
    const error = visibleError(meta);

    const isOn = (value: string) =>
        props.multiple
            ? (props.field.value ?? []).includes(value)
            : props.field.value === value;
    const change = (value: string, on: boolean) => {
        if (!props.multiple) {
            void props.helpers.setValue(value);
            return;
        }
        void props.helpers.setValue(
            options
                .map(option => option.value)
                .filter(v => (v === value ? on : isOn(v))),
        );
    };

    return (
        <FieldShell
            label={label}
            labelHidden={labelHidden}
            hint={hint}
            error={error}
            required={required}
            className={className}
        >
            {({ id, "aria-describedby": describedBy }, { labelId }) => {
                const pills = (
                    <div
                        id={id}
                        role={props.multiple ? "group" : "radiogroup"}
                        aria-labelledby={labelId}
                        aria-describedby={describedBy}
                        onBlur={blurOutside(
                            () => void props.helpers.setTouched(true),
                        )}
                        className={cn(
                            "flex flex-wrap",
                            props.multiple ? "gap-4" : "gap-3",
                        )}
                    >
                        {options.map(option => (
                            <label
                                key={option.value}
                                className={cn(
                                    "bg-muted text-foreground outline-ring flex max-w-full cursor-pointer items-center gap-1 rounded-full border border-transparent p-2.75 text-sm leading-[normal] font-medium transition-colors",
                                    "hover:border-input has-checked:border-primary has-checked:text-primary-hover",
                                    "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-solid",
                                    error && "border-danger",
                                )}
                            >
                                <input
                                    type={props.multiple ? "checkbox" : "radio"}
                                    name={name}
                                    value={option.value}
                                    checked={isOn(option.value)}
                                    aria-invalid={error ? true : undefined}
                                    onChange={event =>
                                        change(
                                            option.value,
                                            event.target.checked,
                                        )
                                    }
                                    className="peer sr-only"
                                />
                                {props.multiple && (
                                    <>
                                        <CircleIcon
                                            aria-hidden="true"
                                            className="text-muted-foreground size-4 shrink-0 peer-checked:hidden"
                                        />
                                        <CircleCheckIcon
                                            aria-hidden="true"
                                            className="fill-primary text-muted hidden size-4 shrink-0 peer-checked:block"
                                        />
                                    </>
                                )}
                                {option.label}
                            </label>
                        ))}
                    </div>
                );
                if (!boxed) return pills;
                return (
                    <div className="border-input bg-card flex flex-col gap-2 rounded-sm border p-3">
                        {pills}
                        {children}
                    </div>
                );
            }}
        </FieldShell>
    );
}

export { PillsField };
export type { PillsFieldProps };
