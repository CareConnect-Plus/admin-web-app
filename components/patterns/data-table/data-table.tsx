"use client";

import * as React from "react";
import Link from "next/link";
import {
    getCoreRowModel,
    useReactTable,
    type ColumnDef,
    type RowSelectionState,
    type Updater,
} from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";

import type { StateIcon } from "@/components/patterns/states/empty-state";
import {
    EmptyState,
    ErrorState,
    NoResults,
    ProgressBar,
} from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import type { DataTableColumn } from "./columns";
import { Pagination } from "./pagination";
import type { TableStatus } from "./table-status";
import type { SortState } from "./use-table-params";

export type DataTableProps<T> = {
    columns: readonly DataTableColumn<T>[];
    /** The rows of the current page, as returned by the list query. */
    data: readonly T[];
    getRowId: (row: T) => string;
    /** The record's detail page. Leave out when rows open nothing. */
    getRowHref?: (row: T) => string;
    /** Names a row for its checkbox ("Select Sarah Eze"). Defaults to the id. */
    getRowLabel?: (row: T) => string;
    /** The table's accessible name, such as "Sessions". */
    label: string;

    page: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    /** Sent to the API with the query; never stored in the URL. Default 10. */
    pageSize?: number;
    /** Keep the paging row with one page or none ("Page 1 of 1", both ends blocked). */
    alwaysShowPagination?: boolean;

    sort: SortState | null;
    defaultSort?: SortState | null;
    /** null returns to the default sort. */
    onSortChange: (sort: SortState | null) => void;

    /** Use `toTableStatus(query)`. */
    status: TableStatus;
    /** The query's refetch. */
    onRetry: () => void;

    empty: {
        icon: StateIcon;
        title: string;
        text?: React.ReactNode;
        action?: React.ReactNode;
    };
    /** Filters are on or the tab is not the default: shows "no results" instead of empty. */
    hasActiveFilters: boolean;
    onClearFilters: () => void;

    /** Adds the checkbox column and the bulk action bar. */
    selectable?: boolean;
    /** The actions in the bulk bar, given the selected rows of this page. */
    bulkActions?: (selectedRows: T[]) => React.ReactNode;
    /** Changes whenever tab or filters change (from useTableParams); clears the selection. */
    viewKey?: string;

    /**
     * Sits flush inside a parent card (a dashboard panel): no card of its own,
     * only top and bottom borders, and the paging row inside the parent.
     */
    embedded?: boolean;

    className?: string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ColumnMeta = { column: DataTableColumn<any> };

function nextSort(
    field: string,
    current: SortState | null,
    fallback: SortState | null,
): SortState | null {
    const flip = (direction: SortState["direction"]) =>
        direction === "asc" ? "desc" : "asc";

    const onThis = current?.field === field;
    if (!onThis) return { field, direction: "asc" };

    const isDefault =
        fallback !== null &&
        fallback.field === current.field &&
        fallback.direction === current.direction;
    if (isDefault) return { field, direction: flip(current.direction) };
    if (current.direction === "asc") return { field, direction: "desc" };
    return null;
}

function resultsMessage(status: TableStatus, count: number) {
    if (status === "pending" || status === "fetching") return "Loading";
    if (status === "error") return "Could not load results";
    if (count === 0) return "No results";
    return count === 1 ? "Showing 1 result" : `Showing ${count} results`;
}

/**
 * The list table every queue screen uses. Server driven: the API pages and
 * sorts (TanStack Table in manual mode), and the URL holds page, sort, tab
 * and filters through `useTableParams`.
 *
 * - The whole row opens the record: the `rowLink` column holds a real link
 *   whose clickable area stretches over the row (Tab, Enter, cmd click and
 *   middle click all work). Checkboxes and `interactive` cells sit above it.
 * - States: skeleton rows on first load; previous rows plus a thin bar on
 *   later fetches; empty or no results; an inline error with Retry.
 * - A polite status says "Showing N results" after each load.
 */
function DataTable<T>({
    columns,
    data,
    getRowId,
    getRowHref,
    getRowLabel,
    label,
    page,
    totalPages,
    onPageChange,
    pageSize = 10,
    alwaysShowPagination = false,
    sort,
    defaultSort = null,
    onSortChange,
    status,
    onRetry,
    empty,
    hasActiveFilters,
    onClearFilters,
    selectable = false,
    bulkActions,
    viewKey = "",
    embedded = false,
    className,
}: DataTableProps<T>) {
    const labelId = React.useId();

    /*
     * Selection belongs to one view of one result set. It is stored with the
     * scope it was made in, and read as empty once the page, sort, tab,
     * filters or the returned rows change, so it clears without an effect.
     */
    const scope = `${viewKey}|${page}|${sort?.field}.${sort?.direction}`;
    const [selection, setSelection] = React.useState<{
        scope: string;
        rows: readonly T[];
        state: RowSelectionState;
    }>({ scope, rows: data, state: {} });
    const rowSelection =
        selection.scope === scope && selection.rows === data
            ? selection.state
            : {};

    const onRowSelectionChange = (updater: Updater<RowSelectionState>) =>
        setSelection({
            scope,
            rows: data,
            state:
                typeof updater === "function" ? updater(rowSelection) : updater,
        });

    const columnDefs = React.useMemo<ColumnDef<T>[]>(
        () =>
            columns.map(column => ({
                id: column.id,
                header: column.header,
                enableSorting: Boolean(column.enableSorting),
                meta: { column } satisfies ColumnMeta,
            })),
        [columns],
    );

    // TanStack Table returns new functions each render by design.
    // eslint-disable-next-line react-hooks/incompatible-library
    const table = useReactTable<T>({
        data: data as T[],
        columns: columnDefs,
        getRowId: row => getRowId(row),
        getCoreRowModel: getCoreRowModel(),
        manualPagination: true,
        manualSorting: true,
        pageCount: Math.max(totalPages, 0),
        enableRowSelection: selectable,
        enableMultiSort: false,
        state: {
            rowSelection,
            sorting: sort
                ? [{ id: sort.field, desc: sort.direction === "desc" }]
                : [],
        },
        onRowSelectionChange,
    });

    const rows = table.getRowModel().rows;
    const selectedRows = table
        .getSelectedRowModel()
        .rows.map(row => row.original);
    const selectedCount = selectedRows.length;

    const isBusy = status === "pending" || status === "fetching";
    const isEmpty = status === "success" && rows.length === 0;
    const columnCount = columns.length + (selectable ? 1 : 0);

    const allSelected = table.getIsAllPageRowsSelected();
    const someSelected = table.getIsSomePageRowsSelected();

    return (
        <div className={cn("flex flex-col", !embedded && "gap-4", className)}>
            {selectable && (
                <div
                    className={cn(
                        selectedCount > 0
                            ? "border-border bg-card flex min-h-14 items-center gap-3 rounded-xl border px-4 py-2 shadow-xs"
                            : "sr-only",
                    )}
                >
                    <p
                        role="status"
                        className="text-foreground text-sm font-medium"
                    >
                        {selectedCount > 0 ? `${selectedCount} selected` : ""}
                    </p>
                    {selectedCount > 0 && (
                        <div className="ml-auto flex flex-wrap items-center gap-2">
                            {bulkActions?.(selectedRows)}
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => table.resetRowSelection()}
                            >
                                Clear selection
                            </Button>
                        </div>
                    )}
                </div>
            )}

            <div
                aria-busy={isBusy || undefined}
                className={cn(
                    "border-border bg-card relative overflow-hidden",
                    embedded ? "border-y" : "rounded-xl border shadow-sm",
                )}
            >
                {status === "fetching" && <ProgressBar />}
                <p role="status" className="sr-only">
                    {resultsMessage(status, rows.length)}
                </p>

                {isEmpty ? (
                    hasActiveFilters ? (
                        <NoResults onClearFilters={onClearFilters} />
                    ) : (
                        <EmptyState
                            icon={empty.icon}
                            title={empty.title}
                            text={empty.text}
                            action={empty.action}
                        />
                    )
                ) : (
                    <div
                        role="region"
                        aria-labelledby={labelId}
                        // A region that scrolls sideways must be reachable by keyboard (spec 0001, AC-31).
                        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                        tabIndex={0}
                        className="focus-ring-inset overflow-x-auto"
                    >
                        <table className="w-full border-collapse text-left text-sm">
                            <caption id={labelId} className="sr-only">
                                {label}
                            </caption>
                            <thead>
                                <tr>
                                    {selectable && (
                                        <th
                                            scope="col"
                                            className="bg-muted w-12 py-3 pr-0 pl-6 align-middle"
                                        >
                                            <Checkbox
                                                className="align-middle"
                                                aria-label="Select all rows on this page"
                                                checked={allSelected}
                                                indeterminate={
                                                    !allSelected && someSelected
                                                }
                                                disabled={
                                                    rows.length === 0 || isBusy
                                                }
                                                onCheckedChange={checked =>
                                                    table.toggleAllPageRowsSelected(
                                                        Boolean(checked),
                                                    )
                                                }
                                            />
                                        </th>
                                    )}
                                    {table.getFlatHeaders().map(header => {
                                        const { column } = header.column
                                            .columnDef.meta as ColumnMeta;
                                        const sorted =
                                            sort?.field === column.id
                                                ? sort.direction
                                                : null;
                                        const SortIcon =
                                            sorted === "asc"
                                                ? ArrowUpIcon
                                                : sorted === "desc"
                                                  ? ArrowDownIcon
                                                  : ChevronsUpDownIcon;
                                        return (
                                            <th
                                                key={header.id}
                                                scope="col"
                                                aria-sort={
                                                    sorted === "asc"
                                                        ? "ascending"
                                                        : sorted === "desc"
                                                          ? "descending"
                                                          : undefined
                                                }
                                                className={cn(
                                                    "bg-muted text-muted-foreground h-11 px-6 text-xs font-medium whitespace-nowrap",
                                                    column.align === "end" &&
                                                        "text-right",
                                                    column.className,
                                                )}
                                            >
                                                {column.enableSorting ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            onSortChange(
                                                                nextSort(
                                                                    column.id,
                                                                    sort,
                                                                    defaultSort,
                                                                ),
                                                            )
                                                        }
                                                        className="hover:text-foreground focus-ring -mx-1 inline-flex items-center gap-1 rounded-sm px-1 py-0.5 font-medium transition-colors"
                                                    >
                                                        {column.header}
                                                        <SortIcon
                                                            aria-hidden="true"
                                                            className={cn(
                                                                "size-3.5",
                                                                sorted
                                                                    ? "text-foreground"
                                                                    : "text-muted-foreground",
                                                            )}
                                                        />
                                                    </button>
                                                ) : (
                                                    column.header
                                                )}
                                            </th>
                                        );
                                    })}
                                </tr>
                            </thead>
                            <tbody>
                                {status === "pending" ? (
                                    <SkeletonRows
                                        columns={columns}
                                        count={pageSize}
                                        selectable={selectable}
                                    />
                                ) : status === "error" ? (
                                    <tr>
                                        <td
                                            colSpan={columnCount}
                                            className="border-border border-t"
                                        >
                                            <ErrorState onRetry={onRetry} />
                                        </td>
                                    </tr>
                                ) : (
                                    rows.map(row => {
                                        const selected = row.getIsSelected();
                                        const href = getRowHref?.(row.original);
                                        return (
                                            <tr
                                                key={row.id}
                                                data-selected={
                                                    selected || undefined
                                                }
                                                className={cn(
                                                    "border-border data-selected:bg-brand-tint relative border-t transition-colors",
                                                    href && "hover:bg-muted",
                                                )}
                                            >
                                                {selectable && (
                                                    <td className="relative z-10 w-12 py-4 pr-0 pl-6 align-middle">
                                                        <Checkbox
                                                            className="align-middle"
                                                            aria-label={`Select ${getRowLabel?.(row.original) ?? row.id}`}
                                                            checked={selected}
                                                            onCheckedChange={checked =>
                                                                row.toggleSelected(
                                                                    Boolean(
                                                                        checked,
                                                                    ),
                                                                )
                                                            }
                                                        />
                                                    </td>
                                                )}
                                                {columns.map(column => (
                                                    <td
                                                        key={column.id}
                                                        className={cn(
                                                            "text-foreground px-6 py-4 align-middle break-words",
                                                            column.align ===
                                                                "end" &&
                                                                "text-right",
                                                            column.interactive &&
                                                                "relative z-10",
                                                            column.className,
                                                        )}
                                                    >
                                                        <Cell
                                                            column={column}
                                                            row={row.original}
                                                            href={href}
                                                        />
                                                    </td>
                                                ))}
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <Pagination
                page={page}
                totalPages={totalPages}
                onPageChange={onPageChange}
                label={`${label} pages`}
                alwaysShow={alwaysShowPagination}
                className={cn(embedded && "px-6 pt-3")}
            />
        </div>
    );
}

function Cell<T>({
    column,
    row,
    href,
}: {
    column: DataTableColumn<T>;
    row: T;
    href?: string;
}) {
    const primary = column.cell(row);
    const secondary = column.secondary?.(row);

    const first =
        column.rowLink && href ? (
            <Link
                href={href}
                className={cn(
                    "text-foreground font-medium hover:underline",
                    // The link's area covers the whole row; its focus outline is drawn on that area, inset.
                    "after:absolute after:inset-0 after:content-['']",
                    "focus-visible:after:outline-ring focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-solid",
                )}
            >
                {primary}
            </Link>
        ) : (
            primary
        );

    if (secondary === undefined || secondary === null) return first;

    return (
        <div className="flex min-w-0 flex-col">
            <span className={cn(column.rowLink && "font-medium")}>{first}</span>
            <span className="text-muted-foreground text-sm">{secondary}</span>
        </div>
    );
}

function SkeletonRows<T>({
    columns,
    count,
    selectable,
}: {
    columns: readonly DataTableColumn<T>[];
    count: number;
    selectable: boolean;
}) {
    return Array.from({ length: count }, (_, index) => (
        <tr key={index} aria-hidden="true" className="border-border border-t">
            {selectable && (
                <td className="w-12 py-4 pr-0 pl-6">
                    <Skeleton className="size-4 rounded-sm" />
                </td>
            )}
            {columns.map(column => (
                <td
                    key={column.id}
                    className={cn("px-6 py-4", column.className)}
                >
                    <div className="flex flex-col gap-2">
                        <Skeleton
                            className={cn(
                                "h-4",
                                column.rowLink ? "w-32" : "w-24",
                            )}
                        />
                        {column.secondary && (
                            <Skeleton className="h-3.5 w-40" />
                        )}
                    </div>
                </td>
            ))}
        </tr>
    ));
}

export { DataTable };
