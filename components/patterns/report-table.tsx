"use client";

import * as React from "react";

import { Pagination } from "@/components/patterns/data-table/pagination";
import { cn } from "@/lib/utils";

export type ReportColumn<Row> = {
    id: string;
    header: string;
    cell: (row: Row) => React.ReactNode;
    /** A muted second line, such as the patient code under the name. */
    secondary?: (row: Row) => React.ReactNode;
    className?: string;
};

type ReportTableProps<Row> = {
    /** An h2 above the table, and the table's caption. */
    title: string;
    /** The line under the title. */
    description?: React.ReactNode;
    /** Controls under the title, such as the All ratings and Low rated tabs. */
    toolbar?: React.ReactNode;
    /** Shown in place of the table and pagination when there are no rows. */
    empty?: React.ReactNode;
    columns: readonly ReportColumn<Row>[];
    rows: readonly Row[];
    getRowId: (row: Row, index: number) => string;
    pageSize?: number;
    /**
     * For a server that sends one page at a time: `rows` is that page, and
     * `page` counts from 1. Without it, the table pages `rows` itself.
     */
    paging?: {
        page: number;
        totalPages: number;
        onPageChange: (page: number) => void;
    };
};

/**
 * A titled report table with its pagination, as under each report chart
 * (Financial reports, spec 0010; Reports, spec 0014). Report rows open
 * nothing, so this is a plain table, not a DataTable.
 */
export function ReportTable<Row>({
    title,
    description,
    columns,
    rows,
    getRowId,
    pageSize = 5,
    paging,
    toolbar,
    empty,
}: ReportTableProps<Row>) {
    const titleId = React.useId();
    const [ownPage, setOwnPage] = React.useState(1);
    const page = paging?.page ?? ownPage;
    const setPage = paging?.onPageChange ?? setOwnPage;
    const totalPages = Math.max(
        1,
        paging?.totalPages ?? Math.ceil(rows.length / pageSize),
    );
    // A narrower filter can leave the page past the end: show the last one.
    const current = Math.min(page, totalPages);
    const visible = paging
        ? rows
        : rows.slice((current - 1) * pageSize, current * pageSize);

    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex flex-col rounded-xl border pb-6 shadow-sm"
        >
            <div className="flex flex-col gap-1 p-6">
                <h2
                    id={titleId}
                    className="text-foreground text-lg font-semibold"
                >
                    {title}
                </h2>
                {description && (
                    <div className="text-muted-foreground text-sm">
                        {description}
                    </div>
                )}
                {toolbar && <div className="pt-1">{toolbar}</div>}
            </div>
            {rows.length === 0 && empty !== undefined ? (
                empty
            ) : (
                <>
                    <div
                        role="region"
                        aria-labelledby={titleId}
                        // A region that scrolls sideways must be reachable by keyboard.
                        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                        tabIndex={0}
                        // `relative` keeps hidden labels inside the scroll area.
                        className="focus-ring-inset relative overflow-x-auto"
                    >
                        <table className="w-full border-collapse text-left text-sm">
                            <caption className="sr-only">{title}</caption>
                            <thead>
                                <tr>
                                    {columns.map(column => (
                                        <th
                                            key={column.id}
                                            scope="col"
                                            className={cn(
                                                "bg-muted text-muted-foreground h-11 px-6 text-xs font-medium whitespace-nowrap",
                                                column.className,
                                            )}
                                        >
                                            {column.header}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((row, index) => (
                                    <tr
                                        key={getRowId(row, index)}
                                        className="border-border border-t"
                                    >
                                        {columns.map(column => (
                                            <td
                                                key={column.id}
                                                className={cn(
                                                    "text-foreground px-6 py-4 align-middle",
                                                    column.className,
                                                )}
                                            >
                                                <span className="flex min-w-0 flex-col">
                                                    <span>
                                                        {column.cell(row)}
                                                    </span>
                                                    {column.secondary && (
                                                        <span className="text-muted-foreground">
                                                            {column.secondary(
                                                                row,
                                                            )}
                                                        </span>
                                                    )}
                                                </span>
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Pagination
                        page={current}
                        totalPages={totalPages}
                        onPageChange={setPage}
                        label={`${title} pages`}
                        alwaysShow
                        className="border-border border-t px-6 pt-3"
                    />
                </>
            )}
        </section>
    );
}
