"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { notFound } from "next/navigation";

import { Loaded } from "@/components/patterns/states";
import { patientsQueries } from "@/features/patients/api/patientsQueries";
import type { PatientDetail } from "@/features/patients/types";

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
