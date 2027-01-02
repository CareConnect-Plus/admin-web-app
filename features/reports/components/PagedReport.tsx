"use client";

import * as React from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import {
    ReportTable,
    type ReportColumn,
} from "@/components/patterns/report-table";
import { QueryErrorState } from "@/components/patterns/states";
import { Skeleton } from "@/components/ui/skeleton";
import { isAccessDenied } from "@/lib/api/errors";
import type { Page } from "@/lib/api/types";

/** Rows on a report page, as in the Figma. */
export const PAGE_SIZE = 5;

/**
 * The page on screen, back at 1 whenever `filters` change. The old page is
 * forgotten at once, so changing back also starts at 1.
 */
export function useReportPage(filters: string) {
    const [at, setAt] = React.useState({ filters, page: 1 });
    const changed = at.filters !== filters;
    if (changed) setAt({ filters, page: 1 });
    return [
        changed ? 1 : at.page,
        (page: number) => setAt({ filters, page }),
    ] as const;
}

/**
 * A report table whose pages come from the API. Its title and controls stay
 * while the rows load or fail, so changing a filter never loses the focus. A
 * refusal hides rows that were already on screen (spec 0014 AC-13).
 */
export function PagedReport<Row>({
    query,
    label,
    page,
    onPageChange,
    empty,
    ...table
}: {
    query: UseQueryResult<Page<Row>>;
    /** What is loading, such as "the carer ratings". */
    label: string;
    /** Counts from 1. */
    page: number;
    onPageChange: (page: number) => void;
    title: string;
    description?: React.ReactNode;
    toolbar?: React.ReactNode;
    empty: React.ReactNode;
    columns: readonly ReportColumn<Row>[];
}) {
    const { isPlaceholderData } = query;
    const data = isAccessDenied(query.error) ? undefined : query.data;
    const totalPages = Math.max(1, data?.totalPages ?? 1);
    // The list got shorter since this page was asked for.
    const pastEnd = !!data && !isPlaceholderData && page > totalPages;
    React.useEffect(() => {
        if (pastEnd) onPageChange(totalPages);
    });

    let instead = empty;
    if (!data && query.isError)
        instead = (
            <QueryErrorState
                error={query.error}
                onRetry={() => void query.refetch()}
                title={`We could not load ${label}`}
                className="min-h-96"
            />
        );
    else if (!data || pastEnd)
        instead = (
            <div aria-busy="true" className="flex flex-col gap-3 px-6">
                <span
                    role="status"
                    className="sr-only"
                >{`Loading ${label}`}</span>
                {Array.from({ length: PAGE_SIZE }, (_, index) => (
                    <Skeleton key={index} className="h-16 w-full" />
                ))}
            </div>
        );

    return (
        <ReportTable
            {...table}
            rows={data?.items ?? []}
            getRowId={(_row, index) => `${page}-${index}`}
            paging={{ page, totalPages, onPageChange }}
            empty={instead}
        />
    );
}
