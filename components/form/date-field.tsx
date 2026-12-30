"use client";

import * as React from "react";
import { format, isValid, parseISO } from "date-fns";
import { enGB } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";

import { Calendar } from "@/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { FieldShell } from "./field-shell";
import { visibleError, type HelperFieldProps } from "./types";

type DateFieldProps = HelperFieldProps<string | null> & {
    placeholder?: string;
    disabled?: boolean;
    /** Earliest day that can be picked, YYYY-MM-DD. */
    minDate?: string;
    /** Latest day that can be picked, YYYY-MM-DD. */
    maxDate?: string;
    /** Keeps the label for screen readers only, as From and To under one heading. */
    labelHidden?: boolean;
    /** Month and year menus in place of the title, for a date of birth. Needs `minDate` and `maxDate`. */
    yearPicker?: boolean;
    /** The month an empty field opens on: the earliest day's, or the latest day's. */
    opensOn?: "min" | "max";
};

/* Local calendar days, as in DateRangeField: no time zone conversion. */
function toDate(iso: string | null | undefined) {
    if (!iso) return undefined;
    const date = parseISO(iso);
    return isValid(date) ? date : undefined;
}

const toIso = (date: Date) => format(date, "yyyy-MM-dd");
const toLabel = (date: Date) => format(date, "d MMM yyyy", { locale: enGB });

/**
 * One date, picked from the kit calendar, wired to Formik. The value is an
 * ISO date (2026-11-30) or null. The calendar icon sits at the right, as in
 * the Figma forms. Touched is set when the popover closes.
 */
function DateField({
    field,
    meta,
    helpers,
    label,
    hint,
    required,
    className,
    placeholder = "Select date",
    disabled,
    minDate,
    maxDate,
    labelHidden,
    yearPicker = false,
    opensOn = yearPicker ? "max" : "min",
}: DateFieldProps) {
    const error = visibleError(meta);
    const valueId = React.useId();
    const [open, setOpen] = React.useState(false);

    const selected = toDate(field.value);
    const min = toDate(minDate);
    const max = toDate(maxDate);
    const disabledDays = [
        ...(min ? [{ before: min }] : []),
        ...(max ? [{ after: max }] : []),
    ];

    const handleOpenChange = (next: boolean) => {
        setOpen(next);
        // A tick later, so a pick's new value is what gets validated.
        if (!next) setTimeout(() => void helpers.setTouched(true));
    };

    return (
        <FieldShell
            label={label}
            hint={hint}
            error={error}
            required={required}
            className={className}
            labelHidden={labelHidden}
        >
            {({ id, ...a11y }, { labelId }) => (
                <Popover open={open} onOpenChange={handleOpenChange}>
                    <PopoverTrigger
                        id={id}
                        disabled={disabled}
                        aria-labelledby={`${labelId} ${valueId}`}
                        {...a11y}
                        className={cn(
                            "border-input bg-background text-foreground focus-ring flex h-10 w-full items-center justify-between gap-2 rounded-md border px-3.5 text-left text-sm shadow-xs transition-colors",
                            "not-aria-invalid:enabled:hover:border-input-hover not-aria-invalid:data-popup-open:border-primary",
                            "aria-invalid:border-danger",
                            "disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none",
                        )}
                    >
                        <span
                            id={valueId}
                            className={cn(
                                "truncate",
                                !selected && "text-placeholder",
                            )}
                        >
                            {selected ? toLabel(selected) : placeholder}
                        </span>
                        <CalendarIcon
                            aria-hidden="true"
                            className="text-muted-foreground size-5 shrink-0"
                        />
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-auto p-1">
                        <Calendar
                            mode="single"
                            captionLayout={yearPicker ? "dropdown" : "label"}
                            locale={enGB}
                            weekStartsOn={1}
                            selected={selected}
                            onSelect={day => {
                                void helpers.setValue(day ? toIso(day) : null);
                                handleOpenChange(false);
                            }}
                            defaultMonth={
                                selected ??
                                (opensOn === "max" ? max : min) ??
                                new Date()
                            }
                            disabled={disabledDays}
                            startMonth={min}
                            endMonth={max}
                        />
                    </PopoverContent>
                </Popover>
            )}
        </FieldShell>
    );
}

export { DateField };
export type { DateFieldProps };
