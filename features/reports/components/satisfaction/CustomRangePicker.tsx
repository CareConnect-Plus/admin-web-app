"use client";

import * as React from "react";
import { parseISO } from "date-fns";
import { enGB } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import type { DateRange as DayPickerRange } from "react-day-picker";

import { Calendar } from "@/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import type { DateWindow } from "@/features/reports/lib/period";
import { formatDate, toIsoDate } from "@/lib/format";

const localIso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/**
 * The date range for the Custom preset (spec 0014): a button showing the
 * range that opens a two click calendar. Days after today cannot be picked.
 */
export function CustomRangePicker({
    value,
    onChange,
}: {
    value: DateWindow;
    onChange: (value: DateWindow) => void;
}) {
    const [open, setOpen] = React.useState(false);
    const [draft, setDraft] = React.useState<DayPickerRange | undefined>();
    const max = parseISO(toIsoDate(new Date()));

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
        onChange({ from: localIso(start), to: localIso(end) });
        handleOpenChange(false);
    };

    const committed = { from: parseISO(value.from), to: parseISO(value.to) };

    return (
        <Popover open={open} onOpenChange={handleOpenChange}>
            <PopoverTrigger
                aria-label={`Custom date range, ${formatDate(value.from)} to ${formatDate(value.to)}. Change`}
                className="border-input bg-background text-foreground focus-ring hover:border-input-hover data-popup-open:border-primary flex h-11 items-center gap-2 rounded-md border px-3.5 text-sm whitespace-nowrap shadow-xs transition-colors"
            >
                <CalendarIcon
                    aria-hidden="true"
                    className="text-muted-foreground size-4 shrink-0"
                />
                {formatDate(value.from)} – {formatDate(value.to)}
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-1">
                <Calendar
                    mode="range"
                    locale={enGB}
                    weekStartsOn={1}
                    selected={draft ?? committed}
                    onSelect={handleSelect}
                    defaultMonth={committed.from}
                    disabled={[{ after: max }]}
                    endMonth={max}
                />
            </PopoverContent>
        </Popover>
    );
}
