"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { XIcon } from "lucide-react";

import { DateRangeField } from "@/components/form/date-range-field";
import {
    DataTable,
    FiltersPopover,
    SegmentTabs,
    tableFilter,
    TableSearch,
    toTableStatus,
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { QueryErrorState } from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { NotYet, PersonCell } from "@/features/finance/components/FinanceBits";
import { CalendarTickIcon } from "@/features/shell/icons";
import { visitsQueries } from "@/features/visits/api/visitsQueries";
import { VisitStatusBadge } from "@/features/visits/components/VisitStatusBadge";
import type {
    VisitRow,
    VisitStatus,
    VisitSummary,
} from "@/features/visits/types";
import {
    patientName,
    VISIT_STATUS,
    visitDuration,
} from "@/features/visits/visitLabels";
import { formatDate, formatDuration, formatTime } from "@/lib/format";

const tab = (value: string, status: VisitStatus) => ({
    value,
    label: VISIT_STATUS[status].label,
    status,
});
const TABS = [
    { value: "all", label: "All", status: undefined },
    tab("upcoming", "UPCOMING"),
    tab("active", "ACTIVE"),
    tab("overdue", "OVERDUE"),
    tab("completed", "COMPLETED"),
    tab("missed", "MISSED"),
    tab("canceled", "CANCELLED"),
];
const FILTERS = {
    range: tableFilter.isoDateRange(),
    /** One person's visits, as their staff profile links here (spec 0012). */
    carerId: tableFilter.id(),
};
const PAGE_SIZE = 6; // as the Figma table

const COLUMNS: DataTableColumn<VisitRow>[] = [
    {
        id: "patient",
        header: "Name",
        cell: patientName,
        secondary: visit => visit.patientCode ?? undefined,
        rowLink: true,
        className: "whitespace-nowrap",
    },
    {
        id: "ref",
        header: "Visit ID",
        cell: visit => visit.visitRef ?? <NotYet label="No visit ID" />,
        className: "whitespace-nowrap",
    },
    {
        id: "date",
        header: "Date",
        cell: visit =>
            visit.scheduledStart ? (
                formatDate(visit.scheduledStart)
            ) : (
                <NotYet label="No date" />
            ),
        className: "whitespace-nowrap",
    },
    {
        id: "duration",
        header: "Duration",
        cell: visit => {
            const duration = visitDuration(visit);
            return "minutes" in duration ? (
                formatDuration(duration.minutes)
            ) : (
                <NotYet label={duration.missing} />
            );
        },
        className: "whitespace-nowrap",
    },
    {
        id: "scheduled",
        header: "Scheduled Time",
        cell: ({ scheduledStart, scheduledEnd }) =>
            scheduledStart && scheduledEnd ? (
                `${formatTime(scheduledStart)} – ${formatTime(scheduledEnd)}`
            ) : (
                <NotYet label="No scheduled time" />
            ),
        className: "whitespace-nowrap",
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
        cell: visit => <VisitStatusBadge status={visit.status} />,
    },
];

const CARDS: { key: keyof VisitSummary; label: string; hint: string }[] = [
    { key: "total", label: "Total visits", hint: "All visits recorded" },
    {
        key: "completed",
        label: "Completed visits",
        hint: "Visits successfully completed",
    },
    {
        key: "upcoming",
        label: "Upcoming visits",
        hint: "Visits scheduled for a future date",
    },
    {
        key: "missed",
        label: "Missed visits",
        hint: "Visits that were not attended",
    },
];

function VisitFigures() {
    const query = useQuery(visitsQueries.summary());
    if (query.isError && !query.data)
        return (
            <section
                aria-label="Visit figures"
                className="border-border bg-card rounded-xl border"
            >
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title="Could not load the visit figures"
                    className="py-8"
                />
            </section>
        );
    return (
        <MetricGroup className="lg:grid-cols-4">
            {CARDS.map(({ key, label, hint }) => (
                <MetricCard
                    key={key}
                    label={label}
                    hint={hint}
                    loading={query.isPending}
                    value={query.data?.[key] ?? null}
                />
            ))}
        </MetricGroup>
    );
}

/** Visits Management (spec 0017): the totals and every visit. */
export function VisitsScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Visits Management"
                description="Manage patient records, registration, assessments, and care status across your organization."
            />
            <VisitFigures />
            <section
                aria-label="Visits"
                className="border-border bg-card flex flex-col rounded-xl border pt-6 pb-4 shadow-sm"
            >
                <React.Suspense fallback={<TableFallback />}>
                    <VisitsTable />
                </React.Suspense>
            </section>
        </div>
    );
}

/** The API searches, filters and pages. All but the search live in the URL. */
function VisitsTable() {
    const params = useTableParams({
        prefix: "visits",
        tabs: TABS.map(({ value }) => value),
        sortableFields: [],
        filters: FILTERS,
    });
    const status = TABS.find(({ value }) => value === params.tab)?.status;
    const { range, carerId } = params.filters;
    const { draft, search, onChange, clear } = useTableSearch(params);
    const query = useQuery(
        visitsQueries.list({
            ...(status ? { status } : {}),
            ...(search ? { search } : {}),
            ...(range ? { from: range.from, to: range.to } : {}),
            ...(carerId ? { carerId } : {}),
            page: params.page - 1,
            size: PAGE_SIZE,
        }),
    );

    // The rows name the carer. Until one does, the filter still says it is on.
    const carerName = query.data?.items.find(
        ({ carer }) => carer?.id === carerId,
    )?.carer?.name;
    const carerLabel = carerName
        ? `Carer: ${carerName}`
        : "One person’s visits";

    const totalPages = query.data?.totalPages;
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);

    return (
        <SegmentTabs
            label="Visits status"
            tabs={TABS}
            value={params.tab}
            onValueChange={params.setTab}
            // Seven tabs are wider than a phone, so they scroll in their strip.
            className="px-6 **:data-[slot=tabs-list]:max-w-full **:data-[slot=tabs-list]:justify-start **:data-[slot=tabs-list]:overflow-x-auto **:data-[slot=tabs-list]:overflow-y-hidden **:data-[slot=tabs-trigger]:focus-visible:-outline-offset-2"
            actions={
                <>
                    <TableSearch
                        label="Search visits"
                        placeholder="Search by patient, visit ID or carer"
                        value={draft}
                        onChange={onChange}
                    />
                    <FiltersPopover
                        values={params.filters}
                        defaults={params.defaultFilters}
                        activeCount={params.activeFilterCount}
                        onApply={params.setFilters}
                        title="Filter visits"
                    >
                        {formik => (
                            <DateRangeField
                                label="Visit date"
                                field={formik.getFieldProps("range")}
                                meta={formik.getFieldMeta("range")}
                                helpers={formik.getFieldHelpers("range")}
                            />
                        )}
                    </FiltersPopover>
                </>
            }
        >
            {carerId && (
                <div className="flex flex-wrap items-center gap-2 pb-4">
                    <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Remove filter: ${carerLabel}`}
                        onClick={() =>
                            void params.setFilters({ carerId: null })
                        }
                    >
                        {carerLabel}
                        <XIcon data-icon="inline-end" aria-hidden="true" />
                    </Button>
                </div>
            )}
            <DataTable
                embedded
                className="-mx-6"
                label="Visits"
                columns={COLUMNS}
                data={query.data?.items ?? []}
                getRowId={visit => visit.id}
                getRowHref={visit => `/visits/${encodeURIComponent(visit.id)}`}
                page={params.page}
                totalPages={totalPages ?? 0}
                onPageChange={params.setPage}
                pageSize={PAGE_SIZE}
                alwaysShowPagination
                sort={null}
                onSortChange={() => {}}
                status={toTableStatus(query)}
                onRetry={() => void query.refetch()}
                empty={{
                    icon: CalendarTickIcon,
                    title: "No visits yet",
                    text: "No visits have been scheduled yet. Visits will appear here once they are booked.",
                }}
                hasActiveFilters={params.hasActiveFilters || search !== ""}
                onClearFilters={() => {
                    clear();
                    void params.clearAll();
                }}
                viewKey={`${params.viewKey}|${search}`}
            />
        </SegmentTabs>
    );
}

function TableFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-5 px-6">
            <span role="status" className="sr-only">
                Loading visits
            </span>
            <Skeleton className="h-9 w-80" />
            <Skeleton className="h-80 w-full" />
        </div>
    );
}
