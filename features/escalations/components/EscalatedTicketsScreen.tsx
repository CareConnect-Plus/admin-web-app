"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import type { FormikProps } from "formik";

import { SelectField } from "@/components/form/select-field";
import {
    DataTable,
    FiltersPopover,
    Pagination,
    SegmentTabs,
    TableSearch,
    tableFilter,
    toTableStatus,
    useTableParams,
    useUrlSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import {
    AccessDeniedState,
    EmptyState,
    QueryErrorState,
} from "@/components/patterns/states";
import { Skeleton } from "@/components/ui/skeleton";
import { CellText, missing } from "@/features/billing/components/rateColumns";
import { escalationsQueries } from "@/features/escalations/api/escalationsQueries";
import {
    EngineerName,
    EscalationTypeChip,
    SlaDeadline,
    TicketStatusBadge,
} from "@/features/escalations/components/EscalationBits";
import { HeadsetEmptyIcon } from "@/features/escalations/icons";
import { useEngineerChoices } from "@/features/escalations/hooks/useEngineerChoices";
import type { EscalatedTicket } from "@/features/escalations/types";
import { isAccessDenied } from "@/lib/api/errors";

const PAGE_SIZE = 10;

const TABS = [
    { value: "all", label: "All Tickets", status: null },
    { value: "open", label: "Open", status: "OPEN" },
    { value: "in-progress", label: "In progress", status: "IN_PROGRESS" },
    { value: "resolved", label: "Resolved", status: "RESOLVED" },
] as const;

type TicketTab = (typeof TABS)[number]["value"];

/** What the endpoint takes besides the status tab. */
const FILTERS = { engineer: tableFilter.id(), search: tableFilter.text() };

/** The Figma card: 20px padding with its border, 10px corners, no shadow. */
const CARD = {
    className: "rounded-lg p-4.75 shadow-none",
    labelClassName: "text-base font-normal leading-[normal]",
    valueClassName: "leading-[normal] normal-nums",
    hintClassName: "leading-[normal]",
};

/** 44px headers and 72px rows, as in the Figma. */
const CELL = "h-10.5 text-sm whitespace-nowrap [td&]:h-18 [td&]:py-0";

const EMPTY = {
    icon: HeadsetEmptyIcon,
    title: "No support ticket yet",
    text: "Support tickets will appear here when users submit requests for assistance.",
};

const COLUMNS: DataTableColumn<EscalatedTicket>[] = [
    {
        id: "reference",
        header: "Ticket ID",
        cell: ticket => <CellText>{ticket.reference}</CellText>,
        rowLink: true,
        className: CELL,
    },
    {
        id: "originatingTenant",
        header: "Originating Tenant",
        cell: ticket => <CellText>{ticket.tenantName ?? missing}</CellText>,
        className: CELL,
    },
    {
        id: "escalationType",
        header: "Escalation Type",
        cell: ticket =>
            ticket.escalationType ? (
                <EscalationTypeChip type={ticket.escalationType} />
            ) : (
                missing
            ),
        className: CELL,
    },
    {
        id: "engineer",
        header: "Assigned Engineer",
        cell: ticket => (
            <CellText>
                <EngineerName name={ticket.engineerName} />
            </CellText>
        ),
        className: CELL,
    },
    {
        id: "status",
        header: "Status",
        cell: ticket => <TicketStatusBadge status={ticket.status} />,
        className: CELL,
    },
    {
        id: "sla",
        header: "SLA Deadline",
        cell: ticket => (
            <CellText>
                <SlaDeadline ticket={ticket} />
            </CellText>
        ),
        className: `${CELL} min-w-36 [td&]:whitespace-normal`,
    },
];

/**
 * Escalated Support Ticket Management, on the platform portal (spec 0027,
 * Figma nodes 4604:121441 filled and 4604:121535 empty): the tickets
 * organisations escalated to L3. Reads the URL, so it sits inside Suspense.
 */
export function EscalatedTicketsScreen() {
    const params = useTableParams<typeof FILTERS, TicketTab>({
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });

    const status = TABS.find(tab => tab.value === params.tab)?.status ?? null;
    const { engineer, search } = params.filters;
    const searchBox = useUrlSearch(search, next =>
        params.setFilters({ search: next }),
    );
    const query = useQuery(
        escalationsQueries.tickets({
            ...(status ? { status } : {}),
            ...(engineer ? { engineerId: engineer } : {}),
            ...(search ? { search } : {}),
            page: params.page - 1,
            size: PAGE_SIZE,
        }),
    );
    const totalPages = query.data?.totalPages;
    /** No ticket exists at all, not only none that match. */
    const none =
        query.data?.totalItems === 0 &&
        !query.isPlaceholderData &&
        !params.hasActiveFilters;
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                className="[&_h1]:leading-[normal] [&_h1]:font-bold"
                title="Escalated Support Ticket Management"
                description={
                    <span className="block text-base leading-[normal]">
                        Platform-level queue for confirmed bugs and approved
                        enhancements.
                    </span>
                }
            />
            <TicketFigures />
            {/* 23px and 19px, because the Figma's padding includes the border. */}
            <section
                aria-label="Escalated tickets"
                className="border-border bg-card rounded-xl border py-4.75 shadow-xs"
            >
                {isAccessDenied(query.error) ? (
                    <AccessDeniedState />
                ) : (
                    <SegmentTabs
                        label="Ticket status"
                        tabs={TABS}
                        value={params.tab}
                        onValueChange={params.setTab}
                        className="px-5.75 **:data-[slot=tabs-list]:h-11! **:data-[slot=tabs-list]:max-w-full **:data-[slot=tabs-list]:justify-start **:data-[slot=tabs-list]:gap-1 **:data-[slot=tabs-list]:overflow-x-auto **:data-[slot=tabs-list]:p-0.75 **:data-[slot=tabs-trigger]:rounded-sm **:data-[slot=tabs-trigger]:px-2.75 **:data-[slot=tabs-trigger]:font-semibold"
                        actions={
                            <>
                                <TableSearch
                                    label="Search tickets"
                                    placeholder="Search tickets"
                                    value={searchBox.draft}
                                    onChange={searchBox.onChange}
                                />
                                <FiltersPopover
                                    values={{ engineer }}
                                    defaults={{ engineer: null }}
                                    activeCount={engineer ? 1 : 0}
                                    onApply={params.setFilters}
                                >
                                    {formik => (
                                        <EngineerFilter formik={formik} />
                                    )}
                                </FiltersPopover>
                            </>
                        }
                    >
                        {none ? (
                            <NoTickets />
                        ) : (
                            <DataTable
                                {...params.tableProps}
                                onClearFilters={() => {
                                    searchBox.clear();
                                    void params.clearAll();
                                }}
                                embedded
                                className="-mx-5.75 pb-4"
                                label="Escalated tickets"
                                columns={COLUMNS}
                                data={query.data?.items ?? []}
                                getRowId={ticket => ticket.id}
                                getRowHref={ticket =>
                                    `/escalations/${ticket.id}`
                                }
                                totalPages={totalPages ?? 0}
                                pageSize={PAGE_SIZE}
                                alwaysShowPagination
                                status={toTableStatus(query)}
                                onRetry={() => void query.refetch()}
                                empty={EMPTY}
                            />
                        )}
                    </SegmentTabs>
                )}
            </section>
        </div>
    );
}

/**
 * The Figma leaves this filter out. Its list loads when it opens, and a link may
 * name an engineer who is not in it.
 */
function EngineerFilter({
    formik,
}: {
    formik: FormikProps<{ engineer: string | null }>;
}) {
    const { engineers, isPending, hint } = useEngineerChoices();
    const { engineer } = formik.values;
    const options = engineers.map(({ id, name }) => ({
        value: id,
        label: name,
    }));
    if (engineer && !options.some(({ value }) => value === engineer))
        options.unshift({
            value: engineer,
            label: isPending ? "Loading…" : "Unknown engineer",
        });
    return (
        <SelectField
            label="Assigned engineer"
            placeholder="Any engineer"
            hint={hint}
            options={options}
            field={formik.getFieldProps("engineer")}
            meta={formik.getFieldMeta("engineer")}
            helpers={formik.getFieldHelpers("engineer")}
        />
    );
}

/** The four headline figures, all counted by the API. */
function TicketFigures() {
    const query = useQuery(escalationsQueries.summary());
    if (query.isError && (!query.data || isAccessDenied(query.error)))
        return (
            <section
                aria-label="Escalated ticket figures"
                className="border-border bg-card rounded-xl border"
            >
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title="Could not load the ticket figures"
                    className="py-8"
                />
            </section>
        );
    const shared = { loading: query.isPending, ...CARD };
    return (
        <MetricGroup className="lg:grid-cols-4">
            <MetricCard
                label="Total L3 tickets"
                value={query.data?.unresolved ?? null}
                hint="Open & In Progress"
                {...shared}
            />
            <MetricCard
                label="SLA breached"
                value={query.data?.slaBreached ?? null}
                hint="Past the L3 deadline"
                {...shared}
            />
            <MetricCard
                label="At Risk (< 4h to SLA)"
                value={query.data?.atRisk ?? null}
                hint="Approaching L3 deadline"
                {...shared}
            />
            <MetricCard
                label="Resolved"
                value={query.data?.resolved ?? null}
                hint="Resolved & closed tickets"
                {...shared}
            />
        </MetricGroup>
    );
}

/** No ticket exists at all: the Figma draws it without the table's borders. */
function NoTickets() {
    return (
        <div className="pb-4">
            <EmptyState
                size="panel"
                {...EMPTY}
                className="min-h-101 [&_p:last-child]:max-w-86.5"
            />
            <Pagination
                page={1}
                totalPages={1}
                onPageChange={() => {}}
                label="Escalated tickets pages"
                alwaysShow
                className="pt-3"
            />
        </div>
    );
}

/** Holds the page's shape while the URL is read. */
export function EscalatedTicketsFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span role="status" className="sr-only">
                Loading escalated tickets
            </span>
            <Skeleton className="h-14 w-full max-w-3xl" />
            <Skeleton className="h-34 w-full" />
            <Skeleton className="h-161 w-full" />
        </div>
    );
}
