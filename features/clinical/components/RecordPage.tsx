"use client";

import type * as React from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { notFound } from "next/navigation";

import { AccessDeniedState, Loaded } from "@/components/patterns/states";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { isAccessDenied } from "@/lib/api/errors";

/**
 * One clinical record, or its loading, failed, refused and unknown states
 * (spec 0011 AC-3). Losing access takes the record off the screen at once.
 */
export function RecordPage<Data>({
    query,
    label,
    fresh = false,
    children,
}: {
    query: UseQueryResult<Data>;
    /** What is loading, such as "this incident". */
    label: string;
    /** Waits for a new read, so a form never starts from an older copy. */
    fresh?: boolean;
    children: (data: Data) => React.ReactNode;
}) {
    const status = query.error?.status;
    // ASSUMED: an id that is not a UUID answers 400. An unknown one is 404.
    if (!query.data && (status === 404 || status === 400)) notFound();
    if (isAccessDenied(query.error))
        return (
            <div className="border-border bg-card rounded-xl border">
                <AccessDeniedState />
            </div>
        );
    return (
        <div className="flex flex-col gap-6">
            <RefreshNotice queries={[query]} />
            <Loaded
                query={query}
                label={label}
                waiting={fresh && !query.isFetchedAfterMount}
            >
                {children}
            </Loaded>
        </div>
    );
}
