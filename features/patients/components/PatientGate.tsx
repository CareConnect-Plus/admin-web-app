"use client";

import * as React from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { notFound } from "next/navigation";

import { QueryErrorState } from "@/components/patterns/states";
import { Skeleton } from "@/components/ui/skeleton";
import { patientsQueries } from "@/features/patients/api/patientsQueries";
import type { PatientDetail } from "@/features/patients/types";

/**
 * One query's data, or its loading and error states. Data already on screen
 * stays when a later refetch fails.
 */
export function Loaded<Data>({
    query,
    label,
    children,
}: {
    query: UseQueryResult<Data>;
    /** What is loading, such as "the care plan". */
    label: string;
    children: (data: Data) => React.ReactNode;
}) {
    if (query.data !== undefined) return children(query.data);
    if (query.isError)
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

/**
 * Loads the patient a page is about. An unknown patient is the not found page,
 * and so is a discharged one where the page changes the record (`editing`).
 */
export function PatientGate({
    patientId,
    editing = false,
    children,
}: {
    patientId: string;
    editing?: boolean;
    children: (patient: PatientDetail) => React.ReactNode;
}) {
    const query = useQuery(patientsQueries.detail(patientId));
    const status = query.error?.status;
    // ASSUMED: an id that is not a UUID answers 400, an unknown one 404.
    if (!query.data && (status === 404 || status === 400)) notFound();
    return (
        <Loaded query={query} label="this patient">
            {patient => {
                if (editing && patient.careStatus === "INACTIVE_CARE")
                    notFound();
                return children(patient);
            }}
        </Loaded>
    );
}
