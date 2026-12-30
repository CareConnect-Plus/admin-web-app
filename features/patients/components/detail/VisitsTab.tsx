"use client";

import { CalendarDaysIcon } from "lucide-react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import {
    NotYet,
    PersonCell,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import {
    KeyCell,
    RecordsTable,
} from "@/features/patients/components/detail/RecordsTable";
import { VISIT_STATUS } from "@/features/patients/patientLabels";
import type { Patient, PatientVisit } from "@/features/patients/types";
import { formatDate, formatDuration, formatTime } from "@/lib/format";

const COLUMNS: DataTableColumn<PatientVisit>[] = [
    {
        id: "ref",
        header: "Visit ID",
        cell: visit => <KeyCell>{visit.ref}</KeyCell>,
        className: "w-full",
    },
    {
        id: "date",
        header: "Date",
        cell: visit => (
            <span className="whitespace-nowrap">{formatDate(visit.start)}</span>
        ),
    },
    {
        id: "duration",
        header: "Duration",
        cell: visit => (
            <span className="whitespace-nowrap">
                {visit.minutes === null ? (
                    <NotYet label="No visit took place" />
                ) : (
                    formatDuration(visit.minutes)
                )}
            </span>
        ),
    },
    {
        id: "scheduled",
        header: "Scheduled Time",
        cell: visit => (
            <span className="whitespace-nowrap">
                {`${formatTime(visit.start)} – ${formatTime(visit.end)}`}
            </span>
        ),
    },
    {
        id: "carer",
        header: "Carer",
        cell: ({ carer }) => (
            <PersonCell name={carer.name} avatarUrl={carer.avatarUrl} />
        ),
    },
    {
        id: "status",
        header: "Status",
        cell: visit => (
            <StatusBadge status={visit.status} styles={VISIT_STATUS} />
        ),
    },
];

/** Visit history (Figma node 4458:50265). */
export function VisitsTab({ patient }: { patient: Patient }) {
    return (
        <RecordsTable
            prefix="visits"
            label="Visit history"
            tabs={[
                { value: "all", label: "All" },
                { value: "completed", label: "Completed" },
                { value: "missed", label: "Missed" },
            ]}
            rows={patient.visits}
            columns={COLUMNS}
            getRowId={visit => visit.ref}
            statusOf={visit => visit.status}
            carerOf={visit => visit.carer.name}
            empty={{
                icon: CalendarDaysIcon,
                title: "No visits yet",
                text: "Completed and missed visits will appear here once care begins.",
            }}
        />
    );
}
