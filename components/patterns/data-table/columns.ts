import type * as React from "react";

/**
 * One column of a DataTable. Define the list once per screen, at module
 * scope, and type it: `const columns: DataTableColumn<Session>[] = [...]`.
 */
export type DataTableColumn<T> = {
    /** Unique id. For a sortable column it is also the sort field sent to the API. */
    id: string;
    header: string;
    /** The first (or only) line of the cell. */
    cell: (row: T) => React.ReactNode;
    /** An optional second line in muted text, such as the email under a name. */
    secondary?: (row: T) => React.ReactNode;
    /**
     * Exactly one column per table: its first line becomes the link to the
     * row's detail page, and the link's clickable area covers the whole row.
     */
    rowLink?: boolean;
    /** Opt in. The only source of truth for which fields can be sorted. */
    enableSorting?: boolean;
    /**
     * The cell holds its own controls (a menu, a button). It sits above the
     * row link so clicking it never opens the row.
     */
    interactive?: boolean;
    align?: "start" | "end";
    /** Width or min width classes for the column, such as "min-w-56". */
    className?: string;
};

/** The sortable fields for `useTableParams`, taken from the columns. */
export function sortableFieldsOf<T>(columns: readonly DataTableColumn<T>[]) {
    return columns
        .filter(column => column.enableSorting)
        .map(column => column.id);
}
