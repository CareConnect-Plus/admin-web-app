"use client";

import { PillIcon } from "lucide-react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import {
    BARCODE_LABEL,
    EMAR_STATUS,
} from "@/features/clinical/components/clinicalStatus";
import {
    NotYet,
    PersonCell,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import { RecordsTable } from "@/features/patients/components/detail/RecordsTable";
import type { Patient, PatientDose } from "@/features/patients/types";
import { formatDate, formatTime } from "@/lib/format";

const COLUMNS: DataTableColumn<PatientDose>[] = [
    {
        id: "medication",
        header: "Medication Name",
        cell: dose => (
            <span className="whitespace-nowrap">{dose.medication}</span>
        ),
        className: "w-full",
    },
    {
        id: "visit",
        header: "Visit ID",
        cell: dose => (
            <span className="whitespace-nowrap">{dose.visitRef}</span>
        ),
    },
    {
        id: "date",
        header: "Date",
        cell: dose => (
            <span className="whitespace-nowrap">{formatDate(dose.date)}</span>
        ),
    },
    {
        id: "time",
        header: "Timestamp",
        cell: dose =>
            dose.givenAt ? (
                formatTime(dose.givenAt)
            ) : (
                <NotYet label="Not administered" />
            ),
    },
    {
        id: "barcode",
        header: "Barcode Scan",
        cell: dose =>
            dose.barcode === "NONE" ? (
                <NotYet label={BARCODE_LABEL.NONE} />
            ) : (
                <span className="whitespace-nowrap">
                    {BARCODE_LABEL[dose.barcode]}
                </span>
            ),
    },
    {
        id: "carer",
        header: "Carer",
        cell: ({ carer }) =>
            carer ? (
                <PersonCell name={carer.name} avatarUrl={carer.avatarUrl} />
            ) : (
                <NotYet label="No carer recorded" />
            ),
    },
    {
        id: "status",
        header: "Status",
        cell: dose => <StatusBadge status={dose.status} styles={EMAR_STATUS} />,
    },
];

/** eMAR (Figma node 4458:50376). */
export function DosesTab({ patient }: { patient: Patient }) {
    return (
        <RecordsTable
            prefix="emar"
            label="Medication records"
            tabs={[
                { value: "all", label: "All" },
                { value: "administered", label: "Administered" },
                { value: "missed", label: "Missed" },
                { value: "blocked", label: "Blocked" },
            ]}
            rows={patient.doses}
            columns={COLUMNS}
            getRowId={dose => dose.id}
            statusOf={dose => dose.status}
            carerOf={dose => dose.carer?.name ?? null}
            empty={{
                icon: PillIcon,
                title: "No medication records yet",
                text: "Each dose will appear here once a carer records it on a visit.",
            }}
        />
    );
}
