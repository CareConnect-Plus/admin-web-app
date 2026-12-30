"use client";

import * as React from "react";
import { format, parseISO } from "date-fns";
import { enGB } from "date-fns/locale";
import { XIcon } from "lucide-react";
import type { DateRange as DayPickerRange } from "react-day-picker";

import type { DateRange } from "@/components/patterns/data-table";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { DateRangeIcon } from "@/features/billing/icons";
import { formatDate } from "@/lib/format";

/* Local calendar days, as in DateRangeField: no time zone conversion. */
const toIso = (date: Date) => format(date, "yyyy-MM-dd");

/**
 * The Effective Date Range button (Figma node 4604:120301): a two click
 * calendar. Once set, it shows the dates and a button to clear them.
 */
export function EffectiveDateFilter({
    value,
    onChange,
}: {
    value: DateRange | null;
    onChange: (value: DateRange | null) => void;
}) {
    const [open, setOpen] = React.useState(false);
    const [draft, setDraft] = React.useState<DayPickerRange | undefined>();
    const triggerRef = React.useRef<HTMLButtonElement>(null);

    const handleOpenChange = (next: boolean) => {
        setOpen(next);
        setDraft(undefined);
    };

    // The first click sets the start, the second the end, then it commits.
    const handleSelect = (_range: DayPickerRange | undefined, day: Date) => {
        if (!draft?.from) {
            setDraft({ from: day, to: undefined });
            return;
        }
        const [start, end] =
            day < draft.from ? [day, draft.from] : [draft.from, day];
        onChange({ from: toIso(start), to: toIso(end) });
        handleOpenChange(false);
    };

    const committed = value
        ? { from: parseISO(value.from), to: parseISO(value.to) }
        : undefined;

    return (
        <div className="flex items-center gap-2">
            <Popover open={open} onOpenChange={handleOpenChange}>
                <PopoverTrigger
                    render={
                        <Button
                            ref={triggerRef}
                            variant="secondary"
                            size="sm"
                            className="gap-2 px-2.75 font-semibold"
                        >
                            <DateRangeIcon data-icon="inline-start" />
                            {value ? (
                                <>
                                    <span className="sr-only">
                                        Effective Date Range:{" "}
                                    </span>
                                    {`${formatDate(value.from)} to ${formatDate(value.to)}`}
                                </>
                            ) : (
                                "Effective Date Range"
                            )}
                        </Button>
                    }
                />
                <PopoverContent align="start" className="w-auto p-1">
                    <Calendar
                        mode="range"
                        locale={enGB}
                        weekStartsOn={1}
                        selected={draft ?? committed}
                        onSelect={handleSelect}
                        defaultMonth={committed?.from}
                    />
                </PopoverContent>
            </Popover>
            {value && (
                <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Clear Effective Date Range"
                    onClick={() => {
                        onChange(null);
                        triggerRef.current?.focus();
                    }}
                >
                    <XIcon aria-hidden="true" />
                </Button>
            )}
        </div>
    );
}
