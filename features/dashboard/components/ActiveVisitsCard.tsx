"use client";

import * as React from "react";
import { CalendarClockIcon } from "lucide-react";

import {
    DataTable,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
    ACTIVE_VISITS_STUB,
    type ActiveVisitRow,
} from "@/features/dashboard/stub";
import {
    formatDate,
    formatDuration,
    formatNumber,
    formatTime,
} from "@/lib/format";

/** Six rows per page, as in the Figma. */
export const ACTIVE_VISITS_PAGE_SIZE = 6;

// A visit on site now is "in progress", so the info tone (docs/design.md, Tone meanings).
const STATUS_LABEL: Record<ActiveVisitRow["status"], string> = {
    ACTIVE: "Active",
};

const columns: DataTableColumn<ActiveVisitRow>[] = [
    {
        id: "patient",
        header: "Name",
        cell: row => row.patientName,
        secondary: row => row.patientCode,
        rowLink: true,
        className: "min-w-44",
    },
    { id: "visitCode", header: "Visit ID", cell: row => row.visitCode },
    {
        id: "date",
        header: "Date",
        cell: row => formatDate(row.date),
        className: "whitespace-nowrap",
    },
    {
        id: "duration",
        header: "Duration",
        cell: row =>
            row.durationMinutes === null ? (
                <>
                    <span aria-hidden="true">–</span>
                    <span className="sr-only">Not started</span>
                </>
            ) : (
                formatDuration(row.durationMinutes)
            ),
    },
    {
        id: "scheduled",
        header: "Scheduled Time",
        cell: row =>
            `${formatTime(row.scheduledStart)} – ${formatTime(row.scheduledEnd)}`,
        className: "whitespace-nowrap",
    },
    {
        id: "carer",
        header: "Carer",
        cell: row => (
            <span className="flex items-center gap-3">
                <Avatar
                    name={row.carer.name}
                    src={row.carer.avatarUrl}
                    size="md"
                    decorative
                />
                <span className="whitespace-nowrap">{row.carer.name}</span>
            </span>
        ),
    },
    {
        id: "status",
        header: "Status",
        cell: row => (
            <Badge tone="info" dot>
                {STATUS_LABEL[row.status]}
            </Badge>
        ),
    },
];

/** The Active Visits Monitor panel: a count badge, then the paged visit table. */
export function ActiveVisitsCard({ activeCount }: { activeCount: number }) {
    const titleId = React.useId();

    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex flex-col gap-5 rounded-xl border pt-5 pb-4 shadow-sm"
        >
            <div className="flex flex-col items-start gap-2 px-6">
                <h2
                    id={titleId}
                    className="text-foreground text-lg font-semibold"
                >
                    Active Visits Monitor
                </h2>
                <Badge tone="success" size="md">
                    {`${formatNumber(activeCount)} Active ${activeCount === 1 ? "Visit" : "Visits"}`}
                </Badge>
            </div>
            <React.Suspense fallback={<TableFallback />}>
                <ActiveVisitsTable />
            </React.Suspense>
        </section>
    );
}

function ActiveVisitsTable() {
    const params = useTableParams({ prefix: "visits", sortableFields: [] });

    // STUB: paged locally until the active visits endpoint exists.
    const rows = ACTIVE_VISITS_STUB;
    const totalPages = Math.ceil(rows.length / ACTIVE_VISITS_PAGE_SIZE);
    const { clampPage } = params;
    React.useEffect(() => clampPage(totalPages), [totalPages, clampPage]);

    const start = (params.page - 1) * ACTIVE_VISITS_PAGE_SIZE;
    const pageRows = rows.slice(start, start + ACTIVE_VISITS_PAGE_SIZE);

    return (
        <DataTable
            embedded
            label="Active visits"
            columns={columns}
            data={pageRows}
            getRowId={row => row.id}
            // STUB: the visit record page is feature 19; until then rows open the visits section.
            getRowHref={() => "/visits"}
            page={params.page}
            totalPages={totalPages}
            onPageChange={params.setPage}
            pageSize={ACTIVE_VISITS_PAGE_SIZE}
            sort={null}
            onSortChange={() => {}}
            status="success" // STUB: becomes toTableStatus(query)
            onRetry={() => {}} // STUB: becomes the query's refetch
            empty={{
                icon: CalendarClockIcon,
                title: "No active visits",
                text: "Visits in progress will show here.",
            }}
            hasActiveFilters={false}
            onClearFilters={() => {}}
        />
    );
}

function TableFallback() {
    return (
        <div aria-busy="true" className="border-border border-y px-6 py-4">
            <span role="status" className="sr-only">
                Loading active visits
            </span>
            <Skeleton className="h-60 w-full" />
        </div>
    );
}
