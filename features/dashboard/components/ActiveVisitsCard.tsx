"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClockIcon } from "lucide-react";

import {
    DataTable,
    toTableStatus,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { dashboardQueries } from "@/features/dashboard/api/dashboardQueries";
import type { ActiveVisitRow } from "@/features/dashboard/types";
import { isAccessDenied } from "@/lib/api/errors";
import {
    formatDate,
    formatDuration,
    formatNumber,
    formatTime,
    humanizeEnum,
} from "@/lib/format";

/** Six rows per page, as in the Figma. */
export const ACTIVE_VISITS_PAGE_SIZE = 6;

/** A dash for a value the backend sent as null, read out as `label`. */
function Missing({ label }: { label: string }) {
    return (
        <>
            <span aria-hidden="true">–</span>
            <span className="sr-only">{label}</span>
        </>
    );
}

const notRecorded = <Missing label="Not recorded" />;

const columns: DataTableColumn<ActiveVisitRow>[] = [
    {
        id: "patient",
        header: "Name",
        cell: row => row.patientName ?? "Unnamed patient",
        secondary: row => row.patientCode ?? undefined,
        rowLink: true,
        className: "min-w-44",
    },
    {
        id: "visitRef",
        header: "Visit ID",
        cell: row => row.visitRef ?? notRecorded,
    },
    {
        id: "date",
        header: "Date",
        cell: row =>
            row.scheduledStart ? formatDate(row.scheduledStart) : notRecorded,
        className: "whitespace-nowrap",
    },
    {
        id: "duration",
        header: "Duration",
        // The backend sets it at check out, so a visit on site has none yet.
        cell: row =>
            typeof row.actualMinutes === "number" ? (
                formatDuration(row.actualMinutes)
            ) : (
                <Missing label="Not checked out yet" />
            ),
    },
    {
        id: "scheduled",
        header: "Scheduled Time",
        cell: row =>
            row.scheduledStart && row.scheduledEnd
                ? `${formatTime(row.scheduledStart)} – ${formatTime(row.scheduledEnd)}`
                : notRecorded,
        className: "whitespace-nowrap",
    },
    {
        id: "carer",
        header: "Carer",
        cell: row =>
            row.carer ? (
                <span className="flex items-center gap-3">
                    <Avatar
                        name={row.carer.name}
                        src={row.carer.avatarUrl}
                        size="md"
                        decorative
                    />
                    <span className="whitespace-nowrap">{row.carer.name}</span>
                </span>
            ) : (
                notRecorded
            ),
    },
    {
        id: "status",
        header: "Status",
        // A visit on site now is "in progress", so the info tone
        // (docs/design.md, Tone meanings).
        cell: row => (
            <Badge tone={row.status === "ACTIVE" ? "info" : "neutral"} dot>
                {humanizeEnum(row.status)}
            </Badge>
        ),
    },
];

/**
 * The Active Visits Monitor panel: a count badge, then the paged visit table.
 * The badge waits until the dashboard figures have loaded.
 */
export function ActiveVisitsCard({
    activeCount,
}: {
    activeCount: number | undefined;
}) {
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
                {activeCount !== undefined && (
                    <Badge tone="success" size="md">
                        {`${formatNumber(activeCount)} Active ${activeCount === 1 ? "Visit" : "Visits"}`}
                    </Badge>
                )}
            </div>
            <React.Suspense fallback={<TableFallback />}>
                <ActiveVisitsTable />
            </React.Suspense>
        </section>
    );
}

function ActiveVisitsTable() {
    const params = useTableParams({ prefix: "visits", sortableFields: [] });

    const query = useQuery(
        dashboardQueries.activeVisits({
            page: params.page - 1,
            size: ACTIVE_VISITS_PAGE_SIZE,
        }),
    );

    const totalPages = query.data?.totalPages;
    // The setter is recreated every render; an effect event keeps it out of
    // the dependency list, so the clamp runs only when the page count changes.
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);

    // A failed refresh keeps the rows already shown, as the figures do, unless
    // access was refused. The busy bar marks a new page, not the silent 30
    // second refresh.
    const status = toTableStatus({
        ...query,
        isError:
            query.isError &&
            (query.data === undefined || isAccessDenied(query.error)),
        isFetching:
            query.isFetching &&
            (query.isPlaceholderData || query.data === undefined),
    });

    return (
        <DataTable
            embedded
            label="Active visits"
            columns={columns}
            data={query.data?.items ?? []}
            getRowId={row => row.id}
            getRowHref={row => `/visits/${encodeURIComponent(row.id)}`}
            page={params.page}
            totalPages={totalPages ?? 0}
            onPageChange={params.setPage}
            pageSize={ACTIVE_VISITS_PAGE_SIZE}
            sort={null}
            onSortChange={() => {}}
            status={status}
            onRetry={() => void query.refetch()}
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
