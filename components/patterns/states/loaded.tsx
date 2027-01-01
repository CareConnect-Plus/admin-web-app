"use client";

import type * as React from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { Skeleton } from "@/components/ui/skeleton";

import { QueryErrorState } from "./query-error-state";

/**
 * One query's data, or its loading and error states. Data already on screen
 * stays when a later refetch fails.
 */
export function Loaded<Data>({
    query,
    data = query.data,
    label,
    waiting = false,
    children,
}: {
    query: UseQueryResult<Data>;
    /** What to show in place of the query's own data, such as a newer read. */
    data?: Data;
    /** What is loading, such as "the care plan". */
    label: string;
    /** Shows the loading state even with data, until a newer read is in. */
    waiting?: boolean;
    children: (data: Data) => React.ReactNode;
}) {
    if (data !== undefined && !waiting) return children(data);
    if (query.isError && !waiting)
        return (
            <div className="border-border bg-card rounded-xl border">
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title={`We could not load ${label}`}
                />
            </div>
        );
    return (
        <div aria-busy="true" className="flex flex-col gap-6">
            <span className="sr-only" role="status">{`Loading ${label}`}</span>
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-96 w-full rounded-xl" />
        </div>
    );
}
