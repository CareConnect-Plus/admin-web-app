"use client";

import * as React from "react";

import { SelectField } from "@/components/form/select-field";
import {
    DataTable,
    FiltersPopover,
    Pagination,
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
import { EmptyState } from "@/components/patterns/states";
import { Skeleton } from "@/components/ui/skeleton";
import { CellText, missing } from "@/features/billing/components/rateColumns";
import {
    EngineerName,
    EscalationTypeChip,
    TicketStatusBadge,
} from "@/features/escalations/components/EscalationBits";
import { HeadsetEmptyIcon } from "@/features/escalations/icons";
import {
    ENGINEERS_STUB,
    useEscalatedTicketsStub,
} from "@/features/escalations/stubs/escalatedTickets";
import {
    minutesToSla,
    slaDeadlineLabel,
} from "@/features/escalations/ticketLabels";
import type { EscalatedTicket } from "@/features/escalations/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

/** Tickets this close to their deadline are named in the SLA card. */
const DUE_SOON_MINUTES = 30;

const TABS = [
    { value: "all", label: "All Tickets", status: null },
    { value: "open", label: "Open", status: "OPEN" },
    { value: "in-progress", label: "In progress", status: "IN_PROGRESS" },
    { value: "resolved", label: "Resolved", status: "RESOLVED" },
] as const;

type TicketTab = (typeof TABS)[number]["value"];

/** The one filter the endpoint takes besides the status tab. */
const FILTERS = { engineer: tableFilter.id() };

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
                <span
                    className={cn(
                        ticket.slaStatus === "BREACHED" && "text-danger",
                    )}
                >
                    {slaDeadlineLabel(ticket) ?? missing}
                </span>
            </CellText>
        ),
        className: `${CELL} min-w-36 [td&]:whitespace-normal`,
    },
];

/**
 * Escalated Support Ticket Management, on the platform portal (spec 0027,
 * Figma nodes 4604:121441 filled and 4604:121535 empty): the tickets
 * organisations escalated to L3. UI only. Reads the URL, so it sits inside
 * Suspense.
 */
export function EscalatedTicketsScreen() {
    const tickets = useEscalatedTicketsStub().map(d => d.ticket); // STUB: becomes the L3 tickets and summary queries
    const params = useTableParams<typeof FILTERS, TicketTab>({
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });

    const status = TABS.find(tab => tab.value === params.tab)?.status ?? null;
    const { engineer } = params.filters;
    const visible = tickets.filter(
        ticket =>
            (!status || ticket.status === status) &&
            (!engineer || ticket.engineerId === engineer),
    ); // STUB: the endpoint takes `status`, `engineerId` and the page
    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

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
            <TicketFigures tickets={tickets} />
            {/* 23px and 19px, because the Figma's padding includes the border. */}
            <section
                aria-label="Escalated tickets"
                className="border-border bg-card rounded-xl border py-4.75 shadow-xs"
            >
                <SegmentTabs
                    label="Ticket status"
                    tabs={TABS}
                    value={params.tab}
                    onValueChange={params.setTab}
                    className="px-5.75 **:data-[slot=tabs-list]:h-11! **:data-[slot=tabs-list]:max-w-full **:data-[slot=tabs-list]:justify-start **:data-[slot=tabs-list]:gap-1 **:data-[slot=tabs-list]:overflow-x-auto **:data-[slot=tabs-list]:p-0.75 **:data-[slot=tabs-trigger]:rounded-sm **:data-[slot=tabs-trigger]:px-2.75 **:data-[slot=tabs-trigger]:font-semibold"
                    actions={
                        <FiltersPopover
                            values={params.filters}
                            defaults={params.defaultFilters}
                            activeCount={params.activeFilterCount}
                            onApply={params.setFilters}
                        >
                            {formik => (
                                <SelectField
                                    label="Assigned engineer"
                                    placeholder="Any engineer"
                                    options={ENGINEERS_STUB.map(e => ({
                                        value: e.id,
                                        label: e.name,
                                    }))} // STUB: becomes the active platform admins
                                    field={formik.getFieldProps("engineer")}
                                    meta={formik.getFieldMeta("engineer")}
                                    helpers={formik.getFieldHelpers("engineer")}
                                />
                            )}
                        </FiltersPopover>
                    }
                >
                    {tickets.length === 0 ? (
                        <NoTickets />
                    ) : (
                        <DataTable
                            {...params.tableProps}
                            embedded
                            className="-mx-5.75 pb-4"
                            label="Escalated tickets"
                            columns={COLUMNS}
                            data={visible.slice(start, start + PAGE_SIZE)}
                            getRowId={ticket => ticket.id}
                            getRowHref={ticket => `/escalations/${ticket.id}`}
                            totalPages={totalPages}
                            pageSize={PAGE_SIZE}
                            alwaysShowPagination
                            status="success" // STUB: becomes toTableStatus(query)
                            onRetry={() => {}} // STUB: becomes the query's refetch
                            empty={EMPTY}
                        />
                    )}
                </SegmentTabs>
            </section>
        </div>
    );
}

/** The four headline figures. STUB: becomes the L3 support cards query. */
function TicketFigures({ tickets }: { tickets: readonly EscalatedTicket[] }) {
    const count = (test: (ticket: EscalatedTicket) => boolean) =>
        tickets.filter(test).length;
    const breached = count(t => t.slaStatus === "BREACHED");
    const dueSoon = count(
        t =>
            t.slaStatus === "AT_RISK" &&
            (minutesToSla(t) ?? Infinity) <= DUE_SOON_MINUTES,
    );

    return (
        <MetricGroup className="lg:grid-cols-4">
            <MetricCard
                label="Total L3 tickets"
                value={count(t => t.status !== "RESOLVED")}
                hint="Open & In Progress"
                {...CARD}
            />
            <MetricCard
                label="SLA breached"
                value={breached}
                hint={`${breached} breached • ${dueSoon} due within ${DUE_SOON_MINUTES}m`}
                {...CARD}
            />
            <MetricCard
                label="At Risk (< 4h to SLA)"
                value={count(t => t.slaStatus === "AT_RISK")}
                hint="Approaching L3 deadline"
                {...CARD}
            />
            <MetricCard
                label="Resolved"
                value={count(t => t.status === "RESOLVED")}
                hint="Resolved & closed tickets"
                {...CARD}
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
