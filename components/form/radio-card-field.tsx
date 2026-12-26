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
    /**
     * Controls inside the card but outside its label, such as a number box
     * under "Override". Clicking or typing in them never selects the radio,
     * and they are not part of the radio's accessible name.
     */
    content?: React.ReactNode;
};

type RadioCardFieldProps = HelperFieldProps<string | null> & {
    options: readonly RadioCardOption[];
    /** Cards per row. Default 1 (stacked). */
    columns?: 1 | 2 | 3;
    disabled?: boolean;
    /**
     * Draws every card's border and keeps the checked card white, as on the
     * NDPR Export Format cards. Default: only the checked card is drawn.
     */
    bordered?: boolean;
};

const columnClass = {
    1: "grid-cols-1",
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-3",
} as const;

/**
 * The radio cards from Session Details: a radio group where each option is
 * a card with a title, optional description and a badge at its right. The whole
 * card selects (apart from its `content`); only the checked card is drawn,
 * with the `primary` border and `brand-tint` fill. It shows the focus outline when
 * its radio has keyboard focus.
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
    bordered = false,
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
                            <div
                                key={option.value}
                                className={cn(
                                    "rounded-xl border transition-colors",
                                    bordered
                                        ? "border-border hover:border-input"
                                        : // As in the Figma: only the chosen card is drawn.
                                          "hover:border-input has-data-checked:border-primary has-data-checked:bg-brand-tint border-transparent",
                                    "outline-ring has-[[role=radio]:focus-visible]:outline-2 has-[[role=radio]:focus-visible]:outline-offset-2 has-[[role=radio]:focus-visible]:outline-solid",
                                    error &&
                                        "not-has-data-checked:border-danger",
                                    "has-data-disabled:bg-muted has-data-disabled:hover:border-border",
                                )}
                            >
                                <label className="flex cursor-pointer items-start gap-3 p-4 has-data-disabled:cursor-not-allowed">
                                    <RadioGroupItem
                                        value={option.value}
                                        disabled={option.disabled}
                                        aria-describedby={descriptionId}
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
                                    {option.badge && (
                                        <span className="shrink-0 self-center">
                                            {option.badge}
                                        </span>
                                    )}
                                </label>
                                {option.content && (
                                    <div className="-mt-1 pr-4 pb-4 pl-11">
                                        {option.content}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </RadioGroup>
            )}
        </FieldShell>
    );
}

export { RadioCardField };
export type { RadioCardFieldProps };
