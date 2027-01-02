"use client";

import type { UseQueryResult } from "@tanstack/react-query";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { isAccessDenied } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";

/**
 * Says that what is on screen may be old, because the newest refresh failed
 * (spec 0011 AC-3, AC-10). Shows nothing while every query is up to date.
 */
export function RefreshNotice({
    queries,
    retryLabel = "Try again",
}: {
    queries: readonly UseQueryResult<unknown>[];
    retryLabel?: string;
}) {
    const failed = queries.filter(
        query =>
            query.isError &&
            query.data !== undefined &&
            !isAccessDenied(query.error),
    );
    if (failed.length === 0) return null;
    const updated = Math.min(...failed.map(query => query.dataUpdatedAt));
    return (
        <Alert
            tone="warning"
            title="This page could not refresh"
            action={
                <Button
                    variant="secondary"
                    size="sm"
                    loading={failed.some(query => query.isFetching)}
                    onClick={() =>
                        failed.forEach(query => void query.refetch())
                    }
                >
                    {retryLabel}
                </Button>
            }
        >
            {`What you see was last updated ${formatDateTime(updated)}.`}
        </Alert>
    );
}
