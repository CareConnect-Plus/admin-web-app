"use client";

import type { DataTableColumn } from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import {
    NotYet,
    PersonCell,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { CalendarTickIcon } from "@/features/shell/icons";
import { VISIT_STATUS } from "@/features/visits/components/visitStatus";
import {
    VISITS_NOW,
    VISITS_STUB,
    visitMinutes,
    type Visit,
    type VisitStatus,
} from "@/features/visits/stubs/visits";
import { formatDate, formatDuration, formatTime } from "@/lib/format";

const tab = (value: string, status: VisitStatus): FinanceTab<Visit> => ({
    value,
    label: VISIT_STATUS[status].label,
    match: visit => visit.status === status,
});

const TABS: FinanceTab<Visit>[] = [
    { value: "all", label: "All" },
    tab("upcoming", "UPCOMING"),
    tab("active", "ACTIVE"),
    tab("completed", "COMPLETED"),
    tab("missed", "MISSED"),
    tab("canceled", "CANCELED"),
];

const COLUMNS: DataTableColumn<Visit>[] = [
    {
        id: "patient",
        header: "Name",
        cell: visit => visit.patient.name,
        secondary: visit => visit.patient.code,
        rowLink: true,
        className: "whitespace-nowrap",
    },
    {
        id: "ref",
        header: "Visit ID",
        cell: visit => visit.ref,
        className: "whitespace-nowrap",
    },
    {
        id: "date",
        header: "Date",
        cell: visit => formatDate(visit.scheduledStart),
        className: "whitespace-nowrap",
    },
    {
        id: "duration",
        header: "Duration",
        cell: visit => {
            const minutes = visitMinutes(visit, VISITS_NOW);
            return minutes === null ? (
                <NotYet label="Did not take place" />
            ) : (
                formatDuration(minutes)
            );
        },
        className: "whitespace-nowrap",
    },
    {
        id: "scheduled",
        header: "Scheduled Time",
        cell: visit =>
            `${formatTime(visit.scheduledStart)} – ${formatTime(visit.scheduledEnd)}`,
        className: "whitespace-nowrap",
    },
    {
        id: "carer",
        header: "Carer",
        cell: visit => (
            <PersonCell
                name={visit.carer.name}
                avatarUrl={visit.carer.avatarUrl}
            />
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

/** Visits Management (spec 0017): the totals and every visit. UI only. */
export function VisitsScreen({
    visits = VISITS_STUB, // STUB: becomes the visits query
}: {
    visits?: readonly Visit[];
}) {
    const count = (status: VisitStatus) =>
        visits.filter(visit => visit.status === status).length;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Visits Management"
                description="Manage patient records, registration, assessments, and care status across your organization."
            />

            <MetricGroup className="lg:grid-cols-4">
                <MetricCard
                    label="Total visits"
                    value={visits.length}
                    hint="All visits recorded"
                />
                <MetricCard
                    label="Completed visits"
                    value={count("COMPLETED")}
                    hint="Visits successfully completed"
                />
                <MetricCard
                    label="Upcoming visits"
                    value={count("UPCOMING")}
                    hint="Visits scheduled for a future date"
                />
                <MetricCard
                    label="Missed visits"
                    value={count("MISSED")}
                    hint="Visits that were not attended"
                />
            </MetricGroup>

            <FinanceTable
                label="Visits"
                prefix="visits"
                tabs={TABS}
                columns={COLUMNS}
                rows={visits}
                pageSize={6}
                getRowId={visit => visit.ref}
                getRowHref={visit => `/visits/${encodeURIComponent(visit.ref)}`}
                getRowLabel={visit => `${visit.patient.name}, ${visit.ref}`}
                getDate={visit => visit.scheduledStart}
                dateLabel="Visit date"
                empty={{
                    icon: CalendarTickIcon,
                    title: "No visits yet",
                    text: "No visits have been scheduled yet. Visits will appear here once they are booked.",
                }}
            />
        </div>
    );
}
