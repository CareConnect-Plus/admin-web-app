"use client";

import { useQuery } from "@tanstack/react-query";
import { PillIcon } from "lucide-react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import { EMAR_STATUS } from "@/features/clinical/components/clinicalStatus";
import {
    NotYet,
    PersonCell,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import { patientsQueries } from "@/features/patients/api/patientsQueries";
import {
    RecordsTable,
    useRecordParams,
} from "@/features/patients/components/detail/RecordsTable";
import { ROUTES, wordOf } from "@/features/patients/patientLabels";
import type { PatientDetail, PatientDose } from "@/features/patients/types";
import { formatDateTime } from "@/lib/format";

/* The API sends one row for each dose, so a row has its own time, not how often. */
const COLUMNS: DataTableColumn<PatientDose>[] = [
    {
        id: "medication",
        header: "Medication Name",
        cell: dose => dose.medication ?? <NotYet label="Not recorded" />,
    },
    {
        id: "dose",
        header: "Dose / Route",
        cell: ({ dosage, route }) => (
            <span className="whitespace-nowrap">
                {[dosage, route && `(${wordOf(ROUTES, route)})`]
                    .filter(Boolean)
                    .join(" ") || <NotYet label="Not recorded" />}
            </span>
        ),
    },
    {
        id: "scheduled",
        header: "Scheduled Time",
        cell: dose => (
            <span className="whitespace-nowrap">
                {dose.scheduledAt ? (
                    formatDateTime(dose.scheduledAt)
                ) : (
                    <NotYet label="No scheduled time" />
                )}
            </span>
        ),
    },
    {
        id: "updatedBy",
        header: "Last Updated By",
        cell: dose =>
            dose.carerName ? (
                <PersonCell
                    name={dose.carerName}
                    detail={
                        dose.recordedAt
                            ? formatDateTime(dose.recordedAt)
                            : undefined
                    }
                />
            ) : (
                <NotYet label="Not updated yet" />
            ),
    },
    {
        id: "status",
        header: "Status",
        cell: dose => <StatusBadge status={dose.status} styles={EMAR_STATUS} />,
        className: "whitespace-nowrap",
    },
];

/** eMAR: each dose and how it went (Figma node 4676:101718). */
export function DosesTab({ patient }: { patient: PatientDetail }) {
    const params = useRecordParams("emar");
    const query = useQuery(patientsQueries.emar(patient.id, params.request));
    return (
        <RecordsTable
            params={params}
            query={query}
            label="Medication records"
            heading={{
                title: "Electronic Medication Administration Record (eMAR)",
                text: "Synced live with the patient's Care Plan medication schedule and Audit Log.",
            }}
            columns={COLUMNS}
            getRowId={dose => dose.id}
            empty={{
                icon: PillIcon,
                title: "No medication records yet",
                text: "Each dose of the patient's medications will appear here with its status.",
            }}
        />
    );
}
