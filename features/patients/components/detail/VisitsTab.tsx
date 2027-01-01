"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarDaysIcon } from "lucide-react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import { NotYet, PersonCell } from "@/features/finance/components/FinanceBits";
import { patientsQueries } from "@/features/patients/api/patientsQueries";
import {
    KeyCell,
    RecordsTable,
    useRecordParams,
} from "@/features/patients/components/detail/RecordsTable";
import { DotBadge } from "@/features/patients/components/PatientBits";
import { styleOf, VISIT_STATUS } from "@/features/patients/patientLabels";
import type { PatientDetail, PatientVisit } from "@/features/patients/types";
import { formatDate, formatDuration, formatTime } from "@/lib/format";

const TABS = [
    { value: "all", label: "All" },
    { value: "completed", label: "Completed" },
    { value: "missed", label: "Missed" },
];

const COLUMNS: DataTableColumn<PatientVisit>[] = [
    {
        id: "ref",
        header: "Visit ID",
        cell: visit => (
            <KeyCell>
                {visit.visitRef ?? <NotYet label="No visit ID" />}
            </KeyCell>
        ),
        className: "w-full",
    },
    {
        id: "date",
        header: "Date",
        cell: visit => (
            <span className="whitespace-nowrap">
                {visit.scheduledStart ? (
                    formatDate(visit.scheduledStart)
                ) : (
                    <NotYet label="No date" />
                )}
            </span>
        ),
    },
    {
        id: "duration",
        header: "Duration",
        cell: visit => (
            <span className="whitespace-nowrap">
                {visit.actualMinutes === null ? (
                    <NotYet label="No time recorded" />
                ) : (
                    formatDuration(visit.actualMinutes)
                )}
            </span>
        ),
    },
    {
        id: "scheduled",
        header: "Scheduled Time",
        cell: ({ scheduledStart, scheduledEnd }) => (
            <span className="whitespace-nowrap">
                {scheduledStart && scheduledEnd ? (
                    `${formatTime(scheduledStart)} – ${formatTime(scheduledEnd)}`
                ) : (
                    <NotYet label="No scheduled time" />
                )}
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
                <NotYet label="No carer assigned" />
            ),
    },
    {
        id: "status",
        header: "Status",
        cell: visit => <DotBadge style={styleOf(VISIT_STATUS, visit.status)} />,
        className: "whitespace-nowrap",
    },
];

/** Visit history (Figma node 4458:50265). */
export function VisitsTab({ patient }: { patient: PatientDetail }) {
    const params = useRecordParams("visits", TABS);
    const query = useQuery(patientsQueries.visits(patient.id, params.request));
    return (
        <RecordsTable
            params={params}
            query={query}
            label="Visit history"
            columns={COLUMNS}
            getRowId={visit => visit.id}
            empty={{
                icon: CalendarDaysIcon,
                title: "No visits yet",
                text: "Completed and missed visits will appear here once care begins.",
            }}
        />
    );
}
