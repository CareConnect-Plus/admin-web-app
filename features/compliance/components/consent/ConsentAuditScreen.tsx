"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { ShieldCheckIcon } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";

import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
import { DateRangeField } from "@/components/form/date-range-field";
import {
    DataTable,
    FiltersPopover,
    SegmentTabs,
    tableFilter,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { Skeleton } from "@/components/ui/skeleton";
import { CONSENT_EVENT_STATUS } from "@/features/compliance/components/ComplianceBits";
import { ConsentRecordSheet } from "@/features/compliance/components/consent/ConsentRecordSheet";
import {
    CONSENT_EVENTS_STUB,
    CONSENT_METHOD_KEYS,
    CONSENT_METHODS,
    CONSENT_SOURCES,
    CONSENT_TYPE_KEYS,
    CONSENT_TYPES,
    type ConsentEvent,
} from "@/features/compliance/stubs/consent";
import {
    ExportButton,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import { downloadCsv, type CsvColumn } from "@/lib/csv";
import { formatDateTime, toIsoDate } from "@/lib/format";

const TABS = [
    { value: "all", label: "All" },
    { value: "granted", label: "Granted", status: "GRANTED" },
    { value: "withdrawn", label: "Withdrawn", status: "WITHDRAWN" },
] as const;

type ConsentTab = (typeof TABS)[number]["value"];

// ASSUMED: the Filters panel has no Figma frame (spec 0013).
const FILTERS = {
    type: tableFilter.manyOf(CONSENT_TYPE_KEYS),
    method: tableFilter.manyOf(CONSENT_METHOD_KEYS),
    range: tableFilter.isoDateRange(),
};

const TYPE_OPTIONS = CONSENT_TYPE_KEYS.map(key => ({
    value: key,
    label: CONSENT_TYPES[key],
}));
const METHOD_OPTIONS = CONSENT_METHOD_KEYS.map(key => ({
    value: key,
    label: CONSENT_METHODS[key],
}));

const PAGE_SIZE = 10;

/** Two lines in one cell: the name, and a muted detail under it. */
function TwoLine({ main, detail }: { main: string; detail: string }) {
    return (
        <span className="flex min-w-0 flex-col">
            <span className="text-foreground text-base whitespace-nowrap">
                {main}
            </span>
            <span className="text-muted-foreground font-normal whitespace-nowrap">
                {detail}
            </span>
        </span>
    );
}

const COLUMNS: DataTableColumn<ConsentEvent>[] = [
    {
        id: "patient",
        // The Figma reads "Patient/Status"; the column holds the patient (spec 0013).
        header: "Patient",
        cell: event => (
            <TwoLine main={event.patient.name} detail={event.patient.code} />
        ),
        rowLink: true,
        className: "min-w-44",
    },
    {
        id: "timestamp",
        header: "Timestamp",
        cell: event => (
            <time dateTime={event.recordedAt} className="whitespace-nowrap">
                {formatDateTime(event.recordedAt)}
            </time>
        ),
    },
    {
        id: "type",
        header: "Consent Type",
        cell: event => CONSENT_TYPES[event.type],
    },
    {
        id: "actor",
        header: "Granted/Withdrawn By",
        cell: event => (
            <TwoLine
                main={event.actor.name}
                detail={event.actor.relationship}
            />
        ),
    },
    {
        id: "method",
        header: "Method",
        cell: event => CONSENT_METHODS[event.method],
    },
    {
        id: "status",
        header: "Status",
        cell: event => (
            <StatusBadge status={event.status} styles={CONSENT_EVENT_STATUS} />
        ),
    },
];

const CSV_COLUMNS: CsvColumn<ConsentEvent>[] = [
    { header: "Reference", value: e => e.reference },
    { header: "Patient", value: e => e.patient.name },
    { header: "Patient ID", value: e => e.patient.code },
    { header: "Timestamp", value: e => formatDateTime(e.recordedAt) },
    { header: "Consent Type", value: e => CONSENT_TYPES[e.type] },
    { header: "Granted/Withdrawn By", value: e => e.actor.name },
    { header: "Relationship", value: e => e.actor.relationship },
    { header: "Method", value: e => CONSENT_METHODS[e.method] },
    { header: "Source", value: e => CONSENT_SOURCES[e.source] },
    { header: "Status", value: e => CONSENT_EVENT_STATUS[e.status].label },
    { header: "Verification", value: e => e.proof },
];

/**
 * Consent Audit Log (spec 0013): the append only NDPR trail of consent
 * grants and withdrawals. Read only: no control edits or removes an event.
 */
export function ConsentAuditScreen() {
    // STUB: becomes the consent events query.
    const events = CONSENT_EVENTS_STUB;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Consent Audit Log"
                description="Immutable NDPR audit trail of patient and family consent grants and withdrawals."
                actions={
                    <ExportButton
                        onExport={() =>
                            // STUB: becomes the export endpoint.
                            downloadCsv(
                                "consent-audit-log.csv",
                                CSV_COLUMNS,
                                events,
                            )
                        }
                    />
                }
            />

            <React.Suspense fallback={<ScreenFallback />}>
                <ConsentAuditContent events={events} />
            </React.Suspense>
        </div>
    );
}

/**
 * The cards, table and drawer, which read the URL (tab, filters, page and
 * the open record), so they sit inside Suspense.
 *
 * STUB: rows are filtered and paged here until the consent endpoint exists;
 * then the query takes the tab, filters and page instead.
 */
function ConsentAuditContent({ events }: { events: readonly ConsentEvent[] }) {
    const params = useTableParams<typeof FILTERS, ConsentTab>({
        prefix: "consent",
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });
    const searchParams = useSearchParams();
    const [recordId, setRecordId] = useQueryState("record", parseAsString);

    const granted = events.filter(e => e.status === "GRANTED").length;
    const withdrawn = events.length - granted;

    const tab = TABS.find(t => t.value === params.tab);
    const { type, method, range } = params.filters;
    const visible = events.filter(event => {
        if (tab && "status" in tab && event.status !== tab.status) return false;
        if (type.length > 0 && !type.includes(event.type)) return false;
        if (method.length > 0 && !method.includes(event.method)) return false;
        if (range) {
            const day = toIsoDate(event.recordedAt);
            if (day < range.from || day > range.to) return false;
        }
        return true;
    });

    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    /** The list URL as it stands, plus the record to open. */
    const recordHref = (event: ConsentEvent) => {
        const next = new URLSearchParams(searchParams.toString());
        next.set("record", event.id);
        return `/compliance/consent?${next.toString()}`;
    };

    const openEvent = events.find(e => e.id === recordId) ?? null;

    return (
        <>
            <MetricGroup>
                <MetricCard
                    label="Total immutable events"
                    value={events.length}
                    hint="Append-only tamper-evident ledger"
                />
                <MetricCard
                    label="Active grants (Granted)"
                    value={granted}
                    hint="Across Care, NDPR & Device scopes"
                />
                <MetricCard
                    label="Withdrawals logged (Withdrawn)"
                    value={withdrawn}
                    hint="Click to isolate revoked consent events"
                    onHintClick={() => params.setTab("withdrawn")}
                />
            </MetricGroup>

            <section
                aria-label="Consent events"
                className="border-border bg-card flex flex-col rounded-xl border pt-6 pb-4 shadow-sm"
            >
                <SegmentTabs
                    label="Consent status"
                    tabs={TABS}
                    value={params.tab}
                    onValueChange={params.setTab}
                    className="px-6"
                    actions={
                        <FiltersPopover
                            values={params.filters}
                            defaults={params.defaultFilters}
                            activeCount={params.activeFilterCount}
                            onApply={params.setFilters}
                            title="Filters"
                        >
                            {formik => (
                                <div className="flex flex-col gap-5">
                                    <CheckboxGroupField
                                        label="Consent type"
                                        options={TYPE_OPTIONS}
                                        field={formik.getFieldProps("type")}
                                        meta={formik.getFieldMeta("type")}
                                        helpers={formik.getFieldHelpers("type")}
                                    />
                                    <CheckboxGroupField
                                        label="Method"
                                        columns={2}
                                        options={METHOD_OPTIONS}
                                        field={formik.getFieldProps("method")}
                                        meta={formik.getFieldMeta("method")}
                                        helpers={formik.getFieldHelpers(
                                            "method",
                                        )}
                                    />
                                    <DateRangeField
                                        label="Date range"
                                        field={formik.getFieldProps("range")}
                                        meta={formik.getFieldMeta("range")}
                                        helpers={formik.getFieldHelpers(
                                            "range",
                                        )}
                                    />
                                </div>
                            )}
                        </FiltersPopover>
                    }
                >
                    <DataTable
                        embedded
                        className="-mx-6"
                        label="Consent events"
                        columns={COLUMNS}
                        data={visible.slice(start, start + PAGE_SIZE)}
                        getRowId={event => event.id}
                        getRowHref={recordHref}
                        getRowLabel={event =>
                            `${event.patient.name}, ${CONSENT_TYPES[event.type]}`
                        }
                        page={params.page}
                        totalPages={totalPages}
                        onPageChange={params.setPage}
                        pageSize={PAGE_SIZE}
                        alwaysShowPagination
                        sort={null}
                        onSortChange={() => {}}
                        status="success" // STUB: becomes toTableStatus(query)
                        onRetry={() => {}} // STUB: becomes the query's refetch
                        empty={{
                            icon: ShieldCheckIcon,
                            title: "No consent audit log yet",
                            text: "Consent grants and withdrawals will appear here once they have been recorded.",
                        }}
                        hasActiveFilters={params.hasActiveFilters}
                        onClearFilters={params.clearAll}
                        viewKey={params.viewKey}
                    />
                </SegmentTabs>
            </section>

            <ConsentRecordSheet
                event={openEvent}
                onOpenChange={open => {
                    if (!open) void setRecordId(null);
                }}
            />
        </>
    );
}

function ScreenFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span role="status" className="sr-only">
                Loading consent audit log
            </span>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                <Skeleton className="h-36" />
                <Skeleton className="h-36" />
                <Skeleton className="h-36" />
            </div>
            <Skeleton className="h-96 w-full" />
        </div>
    );
}
