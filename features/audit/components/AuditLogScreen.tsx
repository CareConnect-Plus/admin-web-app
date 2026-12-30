"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { parseAsString, useQueryState } from "nuqs";

import {
    DataTable,
    Pagination,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
    AUDIT_FILTERS,
    AuditFilterBar,
    auditWindow,
} from "@/features/audit/components/AuditFilterBar";
import { AuditRecordSheet } from "@/features/audit/components/AuditRecordSheet";
import {
    entityLabel,
    entityTypeLabel,
} from "@/features/audit/components/auditText";
import { FileSolidIcon } from "@/features/audit/icons";
import {
    AUDIT_ACTOR_PHOTOS_STUB,
    AUDIT_LOG_STUB,
} from "@/features/audit/stubs/auditLog";
import type { AuditEvent, AuditRecord } from "@/features/audit/types";
import { ExportButton } from "@/features/finance/components/FinanceBits";
import { Dash } from "@/features/reports/components/ReportBits";
import { inWindow } from "@/features/reports/lib/period";
import { downloadCsv, type CsvColumn } from "@/lib/csv";
import {
    formatDateTime,
    formatDateTimeUtc,
    humanizeEnum,
    toIsoDate,
} from "@/lib/format";

/** Six rows per page, as in the Figma. */
const PAGE_SIZE = 6;

/** The Figma sets this table's cells at 16px. */
function CellText({ children }: { children: React.ReactNode }) {
    return <span className="block text-base leading-[normal]">{children}</span>;
}

function ActorCell({ event }: { event: AuditEvent }) {
    const { actorId, actorName, actorRole } = event;
    if (!actorName) return <Dash label="Actor not recorded" />;
    return (
        <span className="flex items-center gap-3">
            <Avatar
                name={actorName}
                src={actorId && AUDIT_ACTOR_PHOTOS_STUB[actorId]} // STUB:
                size="md"
                decorative
            />
            <span className="flex min-w-0 flex-col leading-[normal]">
                <span className="text-base leading-[normal] font-medium">
                    {actorName}
                </span>
                {actorRole && (
                    <span className="text-muted-foreground">{actorRole}</span>
                )}
            </span>
        </span>
    );
}

/** Widths are the Figma's at 1440px; headers are 14px. */
const COLUMNS: DataTableColumn<AuditEvent>[] = [
    {
        id: "at",
        header: "Timestamp (WAT)",
        cell: event => (
            <CellText>
                <time dateTime={event.at}>{formatDateTime(event.at)}</time>
            </CellText>
        ),
        className: "w-[222px] text-sm whitespace-nowrap",
    },
    {
        id: "event",
        header: "Event Type",
        cell: event => <CellText>{humanizeEnum(event.event)}</CellText>,
        className: "w-[189px] text-sm whitespace-nowrap",
    },
    {
        id: "actor",
        header: "Actor",
        cell: event => <ActorCell event={event} />,
        className: "w-[232px] min-w-[232px] text-sm",
    },
    {
        id: "entity",
        header: "Affected Entity",
        cell: event => (
            <CellText>
                {entityLabel(event) ?? <Dash label="Entity not recorded" />}
            </CellText>
        ),
        className: "w-[236px] min-w-[236px] text-sm",
    },
    {
        id: "ipAddress",
        header: "IP Address",
        cell: event => (
            <CellText>
                {event.ipAddress ?? <Dash label="IP address not recorded" />}
            </CellText>
        ),
        className: "w-[152px] text-sm whitespace-nowrap",
    },
    {
        id: "action",
        header: "Action",
        cell: event => (
            <span className="text-primary font-semibold">
                View <span className="sr-only">{event.reference}</span>
            </span>
        ),
        rowLink: true,
        className: "w-[85px] text-sm whitespace-nowrap",
    },
];

const CSV_COLUMNS: CsvColumn<AuditEvent>[] = [
    { header: "Reference", value: e => e.reference },
    { header: "Timestamp (UTC)", value: e => formatDateTimeUtc(e.at) },
    { header: "Timestamp (WAT)", value: e => formatDateTime(e.at) },
    { header: "Event Type", value: e => humanizeEnum(e.event) },
    { header: "Actor", value: e => e.actorName },
    { header: "Actor Role", value: e => e.actorRole },
    { header: "Affected Entity", value: e => entityLabel(e) },
    {
        header: "Entity Type",
        value: e => e.entity && entityTypeLabel(e.entity),
    },
    { header: "IP Address", value: e => e.ipAddress },
];

/**
 * Platform Audit Log (spec 0020): every Super Admin action, newest first.
 * Read only: no control edits or removes a record. Figma nodes 4604:120011
 * (filled) and 4604:120092 (empty).
 */
export function AuditLogScreen({
    records = AUDIT_LOG_STUB, // STUB: becomes the audit log query
}: {
    records?: readonly AuditRecord[];
}) {
    return (
        <div className="flex flex-col gap-8">
            {/* The filters, page and open record live in the URL. */}
            <React.Suspense fallback={<ScreenFallback />}>
                <AuditLogContent records={records} />
            </React.Suspense>
        </div>
    );
}

function AuditHeader({ actions }: { actions?: React.ReactNode }) {
    return (
        <PageHeader
            title="Platform Audit Log"
            description={
                <span className="block text-base leading-[normal]">
                    Immutable record of all Super Admin actions across the
                    CareConnect platform
                </span>
            }
            actions={actions}
            className="[&>div]:items-center"
        />
    );
}

/**
 * STUB: rows are filtered and paged here; the endpoint takes `event`,
 * `actorId`, `entity`, `from`, `to`, `page` and `size` instead.
 */
function AuditLogContent({ records }: { records: readonly AuditRecord[] }) {
    const params = useTableParams({
        prefix: "audit",
        sortableFields: [],
        filters: AUDIT_FILTERS,
    });
    const searchParams = useSearchParams();
    const [recordId, setRecordId] = useQueryState("record", parseAsString);

    const { event, actor, entity } = params.filters;
    const window = auditWindow(params.filters);
    const visible = records
        .map(record => record.event)
        .filter(
            row =>
                (!event || row.event === event) &&
                (!actor || row.actorId === actor) &&
                (!entity || row.entity === entity) &&
                (!window || inWindow(toIsoDate(row.at), window)),
        );

    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    /** The list URL as it stands, plus the record to open. */
    const recordHref = (row: AuditEvent) => {
        const next = new URLSearchParams(searchParams.toString());
        next.set("record", row.id);
        return `/audit?${next.toString()}`;
    };

    return (
        <>
            <AuditHeader
                actions={
                    <ExportButton
                        onExport={() =>
                            // STUB: becomes the export endpoint.
                            downloadCsv(
                                "platform-audit-log.csv",
                                CSV_COLUMNS,
                                visible,
                            )
                        }
                    />
                }
            />

            <AuditFilterBar
                values={params.filters}
                onChange={params.setFilters}
                onReset={params.resetFilters}
                logIsEmpty={records.length === 0}
            />

            <section
                aria-label="Audit events"
                className="border-border bg-card overflow-hidden rounded-xl border pb-4"
            >
                {records.length === 0 ? (
                    <NoEvents />
                ) : (
                    <DataTable
                        embedded
                        // 72px rows, and no second line under the card's own top border.
                        className="[&_td]:h-18 [&_td]:py-0 [&>div]:border-t-0"
                        label="Audit events"
                        columns={COLUMNS}
                        data={visible.slice(start, start + PAGE_SIZE)}
                        getRowId={row => row.id}
                        getRowHref={recordHref}
                        getRowLabel={row => row.reference}
                        {...params.tableProps}
                        totalPages={totalPages}
                        pageSize={PAGE_SIZE}
                        alwaysShowPagination
                        status="success" // STUB: becomes toTableStatus(query)
                        onRetry={() => {}} // STUB: becomes the query's refetch
                        empty={{
                            icon: FileSolidIcon,
                            title: "No audit events yet",
                        }}
                    />
                )}
            </section>

            <AuditRecordSheet
                // STUB: becomes the record query, by id.
                record={records.find(r => r.event.id === recordId) ?? null}
                onClose={() => void setRecordId(null)}
            />
        </>
    );
}

/** Nothing was ever recorded: the Figma draws it without the table's borders. */
function NoEvents() {
    return (
        <>
            <EmptyState
                size="panel"
                icon={FileSolidIcon}
                title="No audit events yet"
                text={
                    <span className="block max-w-86.5">
                        Platform activity and administrative actions will appear
                        here once events have been recorded.
                    </span>
                }
                className="min-h-[521px]"
            />
            <Pagination
                page={1}
                totalPages={1}
                onPageChange={() => {}}
                label="Audit events pages"
                alwaysShow
                className="px-6 pt-3"
            />
        </>
    );
}

function ScreenFallback() {
    return (
        <>
            <AuditHeader />
            <div aria-busy="true" className="flex flex-col gap-8">
                <span role="status" className="sr-only">
                    Loading audit log
                </span>
                <Skeleton className="h-24.5 w-full" />
                <Skeleton className="h-135 w-full" />
            </div>
        </>
    );
}
