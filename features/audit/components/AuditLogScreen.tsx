"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { parseAsString, useQueryState } from "nuqs";

import {
    DataTable,
    Pagination,
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { AccessDeniedState, EmptyState } from "@/components/patterns/states";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
    auditMutations,
    auditQueries,
} from "@/features/audit/api/auditQueries";
import { AuditFilterBar } from "@/features/audit/components/AuditFilterBar";
import { AuditRecordSheet } from "@/features/audit/components/AuditRecordSheet";
import { entityLabel } from "@/features/audit/components/auditText";
import { useActorChoices } from "@/features/audit/hooks/useActorChoices";
import { FileSolidIcon } from "@/features/audit/icons";
import {
    AUDIT_FILTERS,
    auditFileName,
    isUuid,
} from "@/features/audit/lib/filters";
import type { AuditEvent } from "@/features/audit/types";
import { listStatus } from "@/features/clinical/components/ClinicalList";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { ExportButton } from "@/features/finance/components/FinanceBits";
import { Dash } from "@/features/reports/components/ReportBits";
import { isAccessDenied } from "@/lib/api/errors";
import { downloadBlob } from "@/lib/csv";
import { formatDateTime, humanizeEnum } from "@/lib/format";
import { notify } from "@/lib/notify";

/** Six rows per page, as in the Figma. */
const PAGE_SIZE = 6;

/** The Figma sets this table's cells at 16px. */
function CellText({ children }: { children: React.ReactNode }) {
    return <span className="block text-base leading-[normal]">{children}</span>;
}

function ActorCell({ event }: { event: AuditEvent }) {
    const { actorName, actorRole } = event;
    if (!actorName) return <Dash label="Actor not recorded" />;
    return (
        <span className="flex items-center gap-3">
            {/* The API sends no photo, so this shows initials. */}
            <Avatar name={actorName} size="md" decorative />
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

/**
 * Platform Audit Log (spec 0020): every Super Admin action, newest first.
 * Read only: no control edits or removes a record. Figma nodes 4604:120011
 * (filled) and 4604:120092 (empty).
 */
export function AuditLogScreen() {
    return (
        <div className="flex flex-col gap-8">
            {/* The filters, page and open record live in the URL. */}
            <React.Suspense fallback={<ScreenFallback />}>
                <AuditLogContent />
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

/** The API filters, searches and pages. The URL holds all but the search. */
function AuditLogContent() {
    const params = useTableParams({
        prefix: "audit",
        sortableFields: [],
        filters: AUDIT_FILTERS,
    });
    const { filters } = params;
    const searchBox = useTableSearch(params);
    const searchParams = useSearchParams();
    const [recordId, setRecordId] = useQueryState("record", parseAsString);
    // Stays on the last record while the drawer slides out.
    const [shownId, setShownId] = React.useState(recordId ?? "");
    if (recordId !== null && recordId !== shownId) setShownId(recordId);
    /** Once access is refused nothing is asked again, until the page is reopened. */
    const [refused, setRefused] = React.useState(false);

    const list = useQuery({
        ...auditQueries.list({
            filters,
            search: searchBox.search,
            page: params.page - 1,
            size: PAGE_SIZE,
        }),
        enabled: !refused,
    });
    const record = useQuery({
        ...auditQueries.record(shownId),
        enabled: !refused && recordId !== null && isUuid(shownId),
    });
    // The log works without these, so their failure shows nowhere.
    const choices = useQuery({ ...auditQueries.filters(), enabled: !refused });
    const actors = useActorChoices(filters.actor, !refused);
    const exporting = useMutation(auditMutations.exportLog(useQueryClient()));

    if (
        !refused &&
        (isAccessDenied(list.error) || isAccessDenied(record.error))
    )
        setRefused(true);

    const totalPages = list.data?.totalPages;
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);

    if (refused)
        return (
            <>
                <AuditHeader />
                <div className="border-border bg-card rounded-xl border">
                    <AccessDeniedState />
                </div>
            </>
        );

    const narrowed = params.hasActiveFilters || searchBox.search !== "";
    /** No event was ever recorded, not only none that match. */
    const logIsEmpty =
        list.data?.totalItems === 0 && !list.isPlaceholderData && !narrowed;

    const reset = () => {
        searchBox.clear();
        void params.resetFilters();
    };

    const exportFile = () =>
        exporting.mutate(
            // What the box says, even when the list is still catching up.
            { filters, search: searchBox.draft.trim() },
            {
                onSuccess: file => {
                    downloadBlob(auditFileName(filters), file);
                    notify.success(
                        "Audit log exported",
                        "Check your downloads folder for the CSV file.",
                    );
                },
            },
        );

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
                        loading={exporting.isPending}
                        onExport={exportFile}
                    />
                }
            />

            <AuditFilterBar
                search={searchBox.draft}
                onSearch={searchBox.onChange}
                values={filters}
                choices={choices.data}
                actors={actors}
                onChange={params.setFilters}
                onReset={reset}
                logIsEmpty={logIsEmpty}
            />

            <RefreshNotice queries={[list]} retryLabel="Retry" />

            <section
                aria-label="Audit events"
                className="border-border bg-card overflow-hidden rounded-xl border pb-4"
            >
                {logIsEmpty ? (
                    <NoEvents />
                ) : (
                    <DataTable
                        embedded
                        // 72px rows, and no second line under the card's own top border.
                        className="[&_td]:h-18 [&_td]:py-0 [&>div]:border-t-0"
                        label="Audit events"
                        columns={COLUMNS}
                        data={list.data?.items ?? []}
                        getRowId={row => row.id}
                        getRowHref={recordHref}
                        getRowLabel={row => row.reference}
                        {...params.tableProps}
                        hasActiveFilters={narrowed}
                        onClearFilters={reset}
                        totalPages={totalPages ?? 0}
                        pageSize={PAGE_SIZE}
                        alwaysShowPagination
                        status={listStatus(list)}
                        onRetry={() => void list.refetch()}
                        empty={{
                            icon: FileSolidIcon,
                            title: "No audit events yet",
                        }}
                    />
                )}
            </section>

            <AuditRecordSheet
                open={recordId !== null}
                exists={isUuid(shownId)}
                query={record}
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
