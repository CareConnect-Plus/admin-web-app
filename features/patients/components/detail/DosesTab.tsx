"use client";

import { PillIcon } from "lucide-react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import { EMAR_STATUS } from "@/features/clinical/components/clinicalStatus";
import {
    PersonCell,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import { RecordsTable } from "@/features/patients/components/detail/RecordsTable";
import { DOSE_FREQUENCY, ROUTES } from "@/features/patients/patientLabels";
import type { Patient, PatientDose } from "@/features/patients/types";

const COLUMNS: DataTableColumn<PatientDose>[] = [
    {
        id: "medication",
        header: "Medication Name",
        cell: dose => dose.medication,
    },
    {
        id: "dose",
        header: "Dose / Route",
        cell: dose => (
            <span className="whitespace-nowrap">
                {`${dose.dosage} (${ROUTES[dose.route]})`}
            </span>
        ),
    },
    {
        id: "frequency",
        header: "Frequency / Time",
        cell: dose => (
            <span className="whitespace-nowrap">
                {`${DOSE_FREQUENCY[dose.frequency]} · ${dose.times.join(" & ")}`}
            </span>
        ),
    },
    {
        id: "updatedBy",
        header: "Last Updated By",
        cell: ({ updatedBy }) => (
            <PersonCell
                name={updatedBy.name}
                detail={updatedBy.role}
                avatarUrl={updatedBy.avatarUrl}
            />
        ),
    },
    {
        id: "status",
        header: "Today's Status",
        cell: dose => <StatusBadge status={dose.status} styles={EMAR_STATUS} />,
        className: "whitespace-nowrap",
    },
];

/** eMAR: each medication and today's doses (Figma node 4676:101718). */
export function DosesTab({ patient }: { patient: Patient }) {
    return (
        <RecordsTable
            prefix="emar"
            label="Medication records"
            heading={{
                title: "Electronic Medication Administration Record (eMAR)",
                text: "Synced live with the patient's Care Plan medication schedule and Audit Log.",
            }}
            rows={patient.doses}
            columns={COLUMNS}
            getRowId={dose => dose.id}
            empty={{
                icon: PillIcon,
                title: "No medication records yet",
                text: "Each medication on the care plan will appear here with today's status.",
            }}
        />
    );
}
