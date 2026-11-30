"use client";

import * as React from "react";
import { format, isValid, parseISO } from "date-fns";
import { enGB } from "date-fns/locale";
import { CalendarIcon, XIcon } from "lucide-react";
import type { DateRange as DayPickerRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { FieldShell } from "./field-shell";
import { visibleError, type HelperFieldProps } from "./types";

/** ISO calendar days, YYYY-MM-DD. `from` is never after `to`. */
export type DateRangeValue = { from: string; to: string };

type DateRangeFieldProps = HelperFieldProps<DateRangeValue | null> & {
    placeholder?: string;
    disabled?: boolean;
    /** Earliest day that can be picked, YYYY-MM-DD. */
    minDate?: string;
    /** Latest day that can be picked, YYYY-MM-DD. */
    maxDate?: string;
};

/*
 * The calendar works in local calendar days, so ISO strings are read and
 * written as local dates (no time zone conversion), which keeps the picked
 * day the same day everywhere.
 */
function toDate(iso: string | undefined) {
    if (!iso) return undefined;
    const date = parseISO(iso);
    return isValid(date) ? date : undefined;
}

/** The month to open on: the picked start, else today kept inside min and max. */
function startMonth(from?: Date, min?: Date, max?: Date) {
    if (from) return from;
    const today = new Date();
    if (max && today > max) return max;
    if (min && today < min) return min;
    return today;
}

const toIso = (date: Date) => format(date, "yyyy-MM-dd");
const toLabel = (date: Date) => format(date, "d MMM yyyy", { locale: enGB });

/**
 * A date range picker wired to Formik, built on the kit calendar. The value
 * is `{ from, to }` as ISO dates, or null when empty. It commits once both
 * ends are picked, then closes. Touched is set when the popover closes.
 */
function DateRangeField({
    field,
    meta,
    helpers,
    label,
    hint,
    required,
    className,
    placeholder = "Select dates",
    disabled,
    minDate,
    maxDate,
}: DateRangeFieldProps) {
    const error = visibleError(meta);
    const valueId = React.useId();
    const [open, setOpen] = React.useState(false);
    const [draft, setDraft] = React.useState<DayPickerRange | undefined>();

    const value = field.value;
    const from = toDate(value?.from);
    const to = toDate(value?.to);
    const committed: DayPickerRange | undefined = from
        ? { from, to }
        : undefined;

    const min = toDate(minDate);
    const max = toDate(maxDate);
    const disabledDays = [
        ...(min ? [{ before: min }] : []),
        ...(max ? [{ after: max }] : []),
    ];

    const handleOpenChange = (next: boolean) => {
        setOpen(next);
        setDraft(undefined);
        if (!next) void helpers.setTouched(true);
    };

    /*
     * The day picker reports a one day range on the first click, so the two
     * clicks are tracked here: the first sets the start, the second the end
     * (swapped if it falls before the start), then the value commits.
     */
    const handleSelect = (_range: DayPickerRange | undefined, day: Date) => {
        if (!draft?.from) {
            setDraft({ from: day, to: undefined });
            return;
        }
        const [start, end] =
            day < draft.from ? [day, draft.from] : [draft.from, day];
        void helpers.setValue({ from: toIso(start), to: toIso(end) });
        handleOpenChange(false);
    };

    const text =
        from && to ? `${toLabel(from)} to ${toLabel(to)}` : placeholder;

    return (
        <FieldShell
            label={label}
            hint={hint}
            error={error}
            required={required}
            className={className}
        >
            {({ id, ...a11y }, { labelId }) => (
                <div className="relative">
                    <Popover open={open} onOpenChange={handleOpenChange}>
                        <PopoverTrigger
                            id={id}
                            disabled={disabled}
                            aria-labelledby={`${labelId} ${valueId}`}
                            {...a11y}
                            className={cn(
                                "border-input bg-background text-foreground focus-ring flex h-10 w-full items-center gap-2 rounded-md border px-3.5 text-left text-sm shadow-xs transition-colors",
                                "not-aria-invalid:enabled:hover:border-input-hover not-aria-invalid:data-popup-open:border-primary",
                                "aria-invalid:border-danger",
                                "disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none",
                                value && !disabled && "pr-11",
                            )}
                        >
                            <CalendarIcon
                                aria-hidden="true"
                                className="text-muted-foreground size-4 shrink-0"
                            />
                            <span
                                id={valueId}
                                className={cn(
                                    "truncate",
                                    !value && "text-placeholder",
                                )}
                            >
                                {text}
                            </span>
                        </PopoverTrigger>
                        <PopoverContent align="start" className="w-auto p-1">
                            <Calendar
                                mode="range"
                                locale={enGB}
                                weekStartsOn={1}
                                selected={draft ?? committed}
                                onSelect={handleSelect}
                                defaultMonth={startMonth(from, min, max)}
                                disabled={disabledDays}
                                startMonth={min}
                                endMonth={max}
                            />
                        </PopoverContent>
                    </Popover>
                    {value && !disabled && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Clear ${label}`}
                            className="text-muted-foreground absolute top-1/2 right-1.5 size-7 -translate-y-1/2"
                            onClick={() => {
                                void helpers.setValue(null);
                                void helpers.setTouched(true);
                            }}
                        >
                            <XIcon aria-hidden="true" />
                        </Button>
                    )}
                </div>
            )}
        </FieldShell>
    );
}

export { DateRangeField };
export type { DateRangeFieldProps };
