"use client";

import type * as React from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { AccessDeniedState, Loaded } from "@/components/patterns/states";
import { isAccessDenied } from "@/lib/api/errors";

/**
 * One part of a report, with its own loading and failed states. Old data stays
 * when a refresh fails, except on a refusal: losing access takes the patient
 * details off the screen at once (spec 0014 AC-13).
 */
export function ReportPart<Data>({
    query,
    label,
    children,
}: {
    query: UseQueryResult<Data>;
    /** What is loading, such as "the report figures". */
    label: string;
    children: (data: Data) => React.ReactNode;
}) {
    if (isAccessDenied(query.error))
        return (
            <div className="border-border bg-card rounded-xl border">
                <AccessDeniedState />
            </div>
        );
    return (
        <Loaded query={query} label={label}>
            {children}
        </Loaded>
    );
}
