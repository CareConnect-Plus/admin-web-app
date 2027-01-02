"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { ShieldCheckIcon } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";

import { DateRangeField } from "@/components/form/date-range-field";
import {
    FiltersPopover,
    tableFilter,
    useTableParams,
    useTableSearch,
    type DataTableColumn,
    type SegmentTab,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import {
    NOT_RECORDED,
    StateBadge,
} from "@/features/clinical/components/ClinicalBits";
import {
    ClinicalFigures,
    ClinicalList,
    ListBoundary,
    tabValues,
} from "@/features/clinical/components/ClinicalList";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import type { ConsentFilters } from "@/features/compliance/api/complianceApi";
import {
    complianceMutations,
    complianceQueries,
} from "@/features/compliance/api/complianceQueries";
import {
    CONSENT_CODES,
    CONSENT_EVENT,
    CONSENT_METHOD_KEYS,
    CONSENT_METHODS,
    CONSENT_TYPES,
    consentMethod,
    consentType,
} from "@/features/compliance/complianceLabels";
import { ChoiceFilter } from "@/features/compliance/components/consent/ChoiceFilter";
import { ConsentRecordSheet } from "@/features/compliance/components/consent/ConsentRecordSheet";
import { PAGE_SIZE } from "@/features/compliance/rules";
import type { ConsentEvent, ConsentRow } from "@/features/compliance/types";
import { ExportButton } from "@/features/finance/components/FinanceBits";
import { downloadBlob } from "@/lib/csv";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";

const TABS: readonly (SegmentTab<string> & { event?: ConsentEvent })[] = [
    { value: "all", label: "All" },
    { value: "granted", label: "Granted", event: "GRANTED" },
    { value: "withdrawn", label: "Withdrawn", event: "WITHDRAWN" },
];

const FILTERS = {
    type: tableFilter.oneOf(CONSENT_CODES),
    method: tableFilter.oneOf(CONSENT_METHOD_KEYS),
    range: tableFilter.isoDateRange(),
};

/** Two lines in one cell: the name, and a muted detail under it. */
function TwoLine({ main, detail }: { main: string; detail: string | null }) {
    return (
        <span className="flex min-w-0 flex-col">
            <span className="text-foreground text-base whitespace-nowrap">
                {main}
            </span>
            {detail && (
                <span className="text-muted-foreground font-normal whitespace-nowrap">
                    {detail}
                </span>
            )}
        </span>
    );
}

const columns: DataTableColumn<ConsentRow>[] = [
    {
        id: "patient",
        // The Figma reads "Patient/Status"; the column holds the patient.
        header: "Patient",
        cell: row => (
            <TwoLine
                main={row.patientName || NOT_RECORDED}
                detail={row.patientCode || NOT_RECORDED}
            />
        ),
        rowLink: true,
        className: "min-w-44",
    },
    {
        id: "timestamp",
        header: "Timestamp",
        cell: row => (
            <time dateTime={row.at} className="whitespace-nowrap">
                {formatDateTime(row.at)}
            </time>
        ),
    },
    { id: "type", header: "Consent Type", cell: consentType },
    {
        id: "actor",
        header: "Granted/Withdrawn By",
        cell: row => (
            <TwoLine main={row.by || NOT_RECORDED} detail={row.relationship} />
        ),
    },
    {
        id: "method",
        header: "Method",
        cell: row => consentMethod(row.method),
    },
    {
        id: "status",
        header: "Status",
        cell: row => <StateBadge styles={CONSENT_EVENT} value={row.event} />,
    },
];

/**
 * Consent Audit Log (spec 0013): the append only NDPR trail of consent
 * grants and withdrawals. Read only: no control edits or removes an event.
 */
export function ConsentAuditScreen() {
    return (
        <ListBoundary label="consent audit log">
            <ConsentAudit />
        </ListBoundary>
    );
}

function ConsentAudit() {
    const params = useTableParams({
        prefix: "consent",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: FILTERS,
    });
    const search = useTableSearch(params);
    const searchParams = useSearchParams();
    const [recordId, setRecordId] = useQueryState("record", parseAsString);

    const { type, method, range } = params.filters;
    // A filter that is off stays undefined, which leaves it out of the request.
    const filters: ConsentFilters = {
        event: TABS.find(({ value }) => value === params.tab)?.event,
        code: type ?? undefined,
        method: method ?? undefined,
        from: range?.from,
        to: range?.to,
    };
    const summary = useQuery(complianceQueries.consentSummary());
    const list = useQuery(
        complianceQueries.consents({
            ...filters,
            search: search.search || undefined,
            page: params.page - 1,
            size: PAGE_SIZE,
        }),
    );
    const exporting = useMutation(complianceMutations.exportConsents());

    const exportAll = () =>
        exporting.mutate(
            // The words in the box now, even before the list has caught up.
            { ...filters, search: search.draft.trim() || undefined },
            {
                onSuccess: file => {
                    downloadBlob("consent-audit-log.csv", file);
                    notify.success(
                        "Consent audit log exported",
                        "Check your downloads folder for the CSV file.",
                    );
                },
            },
        );

    /** The list's address as it stands, plus the record to open. */
    const recordHref = (row: ConsentRow) => {
        const next = new URLSearchParams(searchParams.toString());
        next.set("record", row.id);
        return `/compliance/consent?${next.toString()}`;
    };

    return (
        <>
            <PageHeader
                title="Consent Audit Log"
                description="Immutable NDPR audit trail of patient and family consent grants and withdrawals."
                actions={
                    <ExportButton
                        onExport={exportAll}
                        loading={exporting.isPending}
                    />
                }
            />
            <RefreshNotice queries={[summary, list]} />
            <ClinicalFigures
                label="consent figures"
                query={summary}
                figures={[
                    {
                        label: "Total immutable events",
                        value: s => s.totalEvents,
                        hint: "Append-only tamper-evident ledger",
                    },
                    { label: "Active grants", value: s => s.activeGrants },
                    {
                        label: "Withdrawals logged",
                        value: s => s.withdrawals,
                        hint: "Click to isolate revoked consent events",
                        onClick: () => void params.setTab("withdrawn"),
                    },
                ]}
            />
            <ClinicalList
                label="Consent events"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search consent events"
                tabs={TABS}
                tabsLabel="Consent event"
                pageSize={PAGE_SIZE}
                filters={
                    <FiltersPopover
                        values={params.filters}
                        defaults={params.defaultFilters}
                        activeCount={params.activeFilterCount}
                        onApply={params.setFilters}
                        title="Filters"
                    >
                        {formik => (
                            <div className="flex flex-col gap-5">
                                <ChoiceFilter
                                    formik={formik}
                                    name="type"
                                    label="Consent type"
                                    allLabel="All consent types"
                                    labels={CONSENT_TYPES}
                                />
                                <ChoiceFilter
                                    formik={formik}
                                    name="method"
                                    label="Method"
                                    allLabel="All methods"
                                    labels={CONSENT_METHODS}
                                />
                                <DateRangeField
                                    label="Date range"
                                    field={formik.getFieldProps("range")}
                                    meta={formik.getFieldMeta("range")}
                                    helpers={formik.getFieldHelpers("range")}
                                />
                            </div>
                        )}
                    </FiltersPopover>
                }
                columns={columns}
                getRowId={row => row.id}
                getRowHref={recordHref}
                empty={{
                    icon: ShieldCheckIcon,
                    title: "No consent audit log yet",
                    text: "Consent grants and withdrawals will appear here once they have been recorded.",
                }}
            />
            <ConsentRecordSheet
                id={recordId || null}
                onClose={() => void setRecordId(null)}
            />
        </>
    );
}
