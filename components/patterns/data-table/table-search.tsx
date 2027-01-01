"use client";

import * as React from "react";
import { SearchIcon } from "lucide-react";

import { Input } from "@/components/ui/input";
import { useDebounce } from "@/hooks/useDebounce";

const SEARCH_DELAY_MS = 300;
const SEARCH_MAX = 100; // ASSUMED:

/**
 * The text in a list's search box, and the `search` to send once typing
 * settles. Kept in component state, because names and phone numbers stay out
 * of the URL (`table-filters.ts`). Pass the list's `useTableParams`.
 */
export function useTableSearch(params: {
    page: number;
    setPage: (page: number) => unknown;
}) {
    const [draft, setDraft] = React.useState("");
    const settled = useDebounce(draft.trim(), SEARCH_DELAY_MS);
    return {
        draft,
        search: draft.trim() && settled, // Clearing the box acts at once.
        /** Goes back to page 1. */
        onChange: (next: string) => {
            setDraft(next);
            if (params.page > 1) void params.setPage(1);
        },
        clear: () => setDraft(""),
    };
}

/** The search box for a table's `actions` slot. */
export function TableSearch({
    label,
    placeholder,
    value,
    onChange,
}: {
    /** Names the box for a screen reader, such as "Search patients". */
    label: string;
    placeholder: string;
    value: string;
    onChange: (value: string) => void;
}) {
    return (
        <div className="relative w-full sm:w-80">
            <SearchIcon
                aria-hidden="true"
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <Input
                type="search"
                aria-label={label}
                placeholder={placeholder}
                autoComplete="off"
                maxLength={SEARCH_MAX}
                value={value}
                onChange={event => onChange(event.target.value)}
                className="h-9 pl-9"
            />
        </div>
    );
}
