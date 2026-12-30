"use client";

import * as React from "react";

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

import { FieldShell } from "./field-shell";
import { visibleError, type HelperFieldProps } from "./types";

export type SelectOption = {
    value: string;
    label: string;
    disabled?: boolean;
    /** Shown before the label in the list and in a single select's value, such as an avatar. */
    icon?: React.ReactNode;
};

type CommonProps = {
    options: readonly SelectOption[];
    placeholder?: string;
    disabled?: boolean;
};

type SingleProps = HelperFieldProps<string | null> &
    CommonProps & { multiple?: false };

type MultipleProps = HelperFieldProps<string[]> &
    CommonProps & { multiple: true };

type SelectFieldProps = SingleProps | MultipleProps;

/**
 * A labelled select wired to Formik. The value is the option's `value`
 * (null or "" for none). `multiple` holds a string array instead, for filters.
 * Touched is set when the popup closes.
 */
function SelectField(props: SelectFieldProps) {
    const {
        meta,
        helpers,
        field,
        label,
        hint,
        required,
        className,
        options,
        placeholder = "Select an option",
        disabled,
        multiple,
    } = props;
    const error = visibleError(meta);

    const labelOf = (value: string) =>
        options.find(option => option.value === value)?.label ?? value;

    const withIcon = (value: string) => {
        const option = options.find(o => o.value === value);
        if (!option?.icon) return labelOf(value);
        return (
            <span className="flex min-w-0 items-center gap-3">
                {option.icon}
                <span className="truncate">{option.label}</span>
            </span>
        );
    };

    const renderValue = (value: unknown) => {
        if (multiple) {
            const values = (value as string[] | null) ?? [];
            if (values.length === 0) return placeholder;
            if (values.length === 1) return withIcon(values[0]);
            if (values.length <= 2) return values.map(labelOf).join(", ");
            return `${values.length} selected`;
        }
        return value ? withIcon(value as string) : placeholder;
    };

    const value = multiple
        ? ((field.value as string[] | null) ?? [])
        : (field.value as string | null) || null;

    const isEmpty = multiple
        ? (value as string[]).length === 0
        : value === null;

    return (
        <FieldShell
            label={label}
            hint={hint}
            error={error}
            required={required}
            className={className}
        >
            {a11y => (
                <Select
                    name={field.name}
                    value={value}
                    multiple={multiple}
                    disabled={disabled}
                    onValueChange={next => {
                        // Both branches hand Formik the value shape it holds.
                        void (helpers as MultipleProps["helpers"]).setValue(
                            next as never,
                        );
                    }}
                    onOpenChange={open => {
                        // Picking an option also closes the popup. Touching in
                        // the same tick validates the old value, and that
                        // result can land after the new one, leaving a stale
                        // "required" error. A tick later Formik reads the new value.
                        if (!open)
                            setTimeout(() => void helpers.setTouched(true));
                    }}
                >
                    <SelectTrigger {...a11y}>
                        <SelectValue
                            data-placeholder={isEmpty ? "" : undefined}
                        >
                            {renderValue}
                        </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        {options.map(option => (
                            <SelectItem
                                key={option.value}
                                value={option.value}
                                disabled={option.disabled}
                            >
                                {option.icon ? (
                                    <span className="flex min-w-0 items-center gap-3">
                                        {option.icon}
                                        <span className="truncate">
                                            {option.label}
                                        </span>
                                    </span>
                                ) : (
                                    option.label
                                )}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}
        </FieldShell>
    );
}

export { SelectField };
export type { SelectFieldProps };
