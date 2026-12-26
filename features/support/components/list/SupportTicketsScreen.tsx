"use client";

import * as React from "react";
import { HeadsetIcon } from "lucide-react";

import {
    DataTable,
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import {
    AgentCell,
    LevelChip,
    SlaText,
    TICKET_STATUS,
} from "@/features/support/components/SupportBits";
import {
    AT_RISK_MINUTES,
    DEFLECTION_STUB,
    ESCALATION_LEVEL_KEYS,
    ESCALATION_LEVELS,
    ISSUE_TYPES,
    SUPPORT_TICKETS_STUB,
    type EscalationLevel,
    type SupportTicket,
} from "@/features/support/stubs/tickets";

const TABS = [
    { value: "all", label: "All Tickets" },
    { value: "open", label: "Open", status: "OPEN" },
    { value: "in-progress", label: "In progress", status: "IN_PROGRESS" },
    { value: "escalated", label: "Escalated", status: "ESCALATED" },
    { value: "resolved", label: "Resolved", status: "RESOLVED" },
] as const;

type TicketTab = (typeof TABS)[number]["value"];

const FILTERS = { level: tableFilter.oneOf(ESCALATION_LEVEL_KEYS) };

const ALL_LEVELS = "all";
const LEVEL_OPTIONS = [
    { value: ALL_LEVELS, label: "All Escalation Level" },
    ...ESCALATION_LEVEL_KEYS.map(level => ({
        value: level,
        label: ESCALATION_LEVELS[level],
    })),
];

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

const COLUMNS: DataTableColumn<SupportTicket>[] = [
    {
        id: "ref",
        header: "Ticket ID",
        cell: ticket => ticket.ref,
        rowLink: true,
        className: "whitespace-nowrap",
    },
    {
        id: "issueType",
        header: "Issue Type",
        cell: ticket => ISSUE_TYPES[ticket.issueType],
        className: "whitespace-nowrap",
    },
    {
        id: "raisedBy",
        header: "Raised By",
        cell: ticket => (
            <TwoLine
                main={ticket.raisedBy.name}
                detail={ticket.raisedBy.role}
            />
        ),
    },
    {
        id: "level",
        header: "Escalation Level",
        cell: ticket => <LevelChip level={ticket.level} />,
    },
    {
        id: "agent",
        header: "Assigned Agents",
        cell: ticket => <AgentCell ticket={ticket} />,
    },
    {
        id: "status",
        header: "Status",
        cell: ticket => (
            <StatusBadge status={ticket.status} styles={TICKET_STATUS} />
        ),
    },
    {
        id: "sla",
        header: "SLA Deadline",
        cell: ticket => <SlaText sla={ticket.sla} />,
        className: "min-w-28",
    },
];

/**
 * Support Ticket Management (spec 0016): the ticket queue across the L1, L2
 * and L3 escalation levels, with its SLA position. UI only.
 */
export function SupportTicketsScreen() {
    // STUB: becomes the support tickets query.
    const tickets = SUPPORT_TICKETS_STUB;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Support Ticket Management"
                description="Resolve L1 self-service deflections, manage L2 tenant operations tickets, and escalate confirmed bugs or enhancements to L3."
            />

            <React.Suspense fallback={<ScreenFallback />}>
                <SupportTicketsContent tickets={tickets} />
            </React.Suspense>
        </div>
    );
}

/** The four headline figures (spec 0016, Metric cards). */
function TicketMetrics({ tickets }: { tickets: readonly SupportTicket[] }) {
    const activeL2 = tickets.filter(
        t =>
            t.level === "L2" &&
            (t.status === "OPEN" || t.status === "IN_PROGRESS"),
    );
    const unassigned = activeL2.filter(t => t.agent === null).length;
    const breached = tickets.filter(t => t.sla.state === "BREACHED").length;
    const atRisk = tickets.filter(
        t => t.sla.state === "DUE" && t.sla.minutes <= AT_RISK_MINUTES,
    ).length;
    const escalated = tickets.filter(
        t => t.level === "L3" && t.status === "ESCALATED",
    ).length;
    const platformResolved = tickets.filter(
        t => t.level === "L3" && t.status === "RESOLVED",
    ).length;
    const { deflected, total } = DEFLECTION_STUB; // STUB: becomes the Help Docs figures

    return (
        <MetricGroup className="lg:grid-cols-4">
            <MetricCard
                label="Open & In progress (L2)"
                value={activeL2.length}
                hint={`${unassigned} unassigned awaiting agent claim`}
            />
            <MetricCard
                label="SLA breached / At risk"
                value={breached + atRisk}
                hint={`${breached} breached • ${atRisk} due within ${AT_RISK_MINUTES}m`}
            />
            <MetricCard
                label="Escalated to platform (L3)"
                value={escalated}
                hint={`${platformResolved} platform resolved`}
            />
            <MetricCard
                label="L1 self-service deflection"
                value={total === 0 ? 0 : deflected / total}
                format="percent"
                digits={0}
                hint={`${deflected} of ${total} deflected via Help Docs`}
            />
        </MetricGroup>
    );
}

/**
 * The cards and the table, which read the URL (tab, level and page), so they
 * sit inside Suspense.
 *
 * STUB: rows are filtered and paged here until the support endpoint exists;
 * then the query takes the tab, level and page instead.
 */
function SupportTicketsContent({
    tickets,
}: {
    tickets: readonly SupportTicket[];
}) {
    const params = useTableParams<typeof FILTERS, TicketTab>({
        prefix: "tickets",
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });

    const tab = TABS.find(t => t.value === params.tab);
    const { level } = params.filters;
    const visible = tickets.filter(ticket => {
        if (tab && "status" in tab && ticket.status !== tab.status) {
            return false;
        }
        if (level && ticket.level !== level) return false;
        return true;
    });

    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    return (
        <>
            <TicketMetrics tickets={tickets} />

            <section
                aria-label="Support tickets"
                className="border-border bg-card flex flex-col rounded-xl border pt-5 pb-4 shadow-sm"
            >
                <SegmentTabs
                    label="Ticket status"
                    tabs={TABS}
                    value={params.tab}
                    onValueChange={params.setTab}
                    className="px-6"
                    actions={
                        <LevelSelect
                            value={level}
                            onChange={next =>
                                params.setFilters({ level: next })
                            }
                        />
                    }
                >
                    <DataTable
                        embedded
                        className="-mx-6"
                        label="Support tickets"
                        columns={COLUMNS}
                        data={visible.slice(start, start + PAGE_SIZE)}
                        getRowId={ticket => ticket.ref}
                        getRowHref={ticket =>
                            `/support/${encodeURIComponent(ticket.ref)}`
                        }
                        getRowLabel={ticket =>
                            `${ticket.ref}, ${ISSUE_TYPES[ticket.issueType]}`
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
                            icon: HeadsetIcon,
                            title: "No support ticket yet",
                            text: "Support tickets will appear here when users submit requests for assistance.",
                        }}
                        hasActiveFilters={params.hasActiveFilters}
                        onClearFilters={params.clearAll}
                        viewKey={params.viewKey}
                    />
                </SegmentTabs>
            </section>
        </>
    );
}

/** "All Escalation Level" or one level, as the Figma draws it beside the tabs. */
function LevelSelect({
    value,
    onChange,
}: {
    value: EscalationLevel | null;
    onChange: (level: EscalationLevel | null) => void;
}) {
    const labelOf = (v: unknown) =>
        LEVEL_OPTIONS.find(option => option.value === v)?.label ?? "";

    return (
        <Select
            value={value ?? ALL_LEVELS}
            onValueChange={next => {
                if (typeof next !== "string") return;
                const level = ESCALATION_LEVEL_KEYS.find(key => key === next);
                onChange(level ?? null);
            }}
        >
            <SelectTrigger
                aria-label="Escalation level"
                className="h-11 w-full sm:w-[229px]"
            >
                <SelectValue>{labelOf}</SelectValue>
            </SelectTrigger>
            <SelectContent>
                {LEVEL_OPTIONS.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                        {option.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

function ScreenFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span role="status" className="sr-only">
                Loading support tickets
            </span>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                <Skeleton className="h-36" />
                <Skeleton className="h-36" />
                <Skeleton className="h-36" />
                <Skeleton className="h-36" />
            </div>
            <Skeleton className="h-96 w-full" />
        </div>
    );
}
