"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { HeadsetIcon } from "lucide-react";

import {
    DataTable,
    SegmentTabs,
    TableSearch,
    tableFilter,
    toTableStatus,
    useTableParams,
    useUrlSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { AccessDeniedState } from "@/components/patterns/states";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
    NOT_RECORDED,
    StateBadge,
} from "@/features/clinical/components/ClinicalBits";
import { ClinicalFigures } from "@/features/clinical/components/ClinicalList";
import { pickersQueries } from "@/features/pickers/api/pickersQueries";
import { supportQueries } from "@/features/support/api/supportQueries";
import {
    AgentCell,
    LevelChip,
    SlaText,
} from "@/features/support/components/SupportBits";
import {
    ESCALATION_LEVELS,
    plainWords,
    TICKET_STATUS,
} from "@/features/support/ticketLabels";
import {
    ESCALATION_LEVEL_KEYS,
    type EscalationLevel,
    type SupportTicket,
} from "@/features/support/types";
import { isAccessDenied } from "@/lib/api/errors";

const TABS = [
    { value: "all", label: "All Tickets", status: undefined },
    { value: "open", label: "Open", status: "OPEN" },
    { value: "in-progress", label: "In progress", status: "IN_PROGRESS" },
    { value: "escalated", label: "Escalated", status: "ESCALATED" },
    { value: "resolved", label: "Resolved", status: "RESOLVED" },
] as const;

type TicketTab = (typeof TABS)[number]["value"];

const FILTERS = {
    level: tableFilter.oneOf(ESCALATION_LEVEL_KEYS),
    agent: tableFilter.id(),
    search: tableFilter.text(),
};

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

const COLUMNS: DataTableColumn<SupportTicket>[] = [
    {
        id: "ref",
        header: "Ticket ID",
        cell: ticket => ticket.reference,
        rowLink: true,
        className: "whitespace-nowrap",
    },
    {
        id: "issueType",
        header: "Issue Type",
        cell: ticket => plainWords(ticket.issueType) || NOT_RECORDED,
        className: "whitespace-nowrap",
    },
    {
        id: "raisedBy",
        header: "Raised By",
        cell: ticket => (
            <TwoLine
                main={ticket.raisedByName || NOT_RECORDED}
                detail={plainWords(ticket.raisedByRole)}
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
        cell: ticket => <AgentCell name={ticket.agentName} />,
    },
    {
        id: "status",
        header: "Status",
        cell: ticket => (
            <StateBadge styles={TICKET_STATUS} value={ticket.status} />
        ),
    },
    {
        id: "sla",
        header: "SLA Deadline",
        cell: ticket => <SlaText ticket={ticket} />,
        className: "min-w-28",
    },
];

/**
 * Support Ticket Management (spec 0016): the organisation's ticket queue at the
 * L2 and L3 escalation levels, with its SLA position.
 */
export function SupportTicketsScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Support Ticket Management"
                description="Manage L2 tenant operations tickets, and escalate confirmed bugs or enhancements to L3."
            />
            <TicketFigures />
            <React.Suspense fallback={<QueueFallback />}>
                <TicketQueue />
            </React.Suspense>
        </div>
    );
}

/** The four headline figures, all counted by the API. */
function TicketFigures() {
    const summary = useQuery(supportQueries.summary());
    return (
        <ClinicalFigures
            label="support figures"
            query={summary}
            figures={[
                {
                    label: "Open & In progress (L2)",
                    value: s => s.openL2,
                    hint: s =>
                        `${s.unassignedL2} unassigned awaiting agent claim`,
                },
                {
                    label: "SLA breached / At risk",
                    value: s => s.slaBreached + s.slaAtRisk,
                    hint: s =>
                        `${s.slaBreached} breached • ${s.slaAtRisk} at risk`,
                },
                {
                    label: "Escalated to platform (L3)",
                    value: s => s.escalatedL3,
                    hint: s => `${s.resolvedByPlatform} platform resolved`,
                },
                {
                    label: "Resolved",
                    value: s => s.resolved,
                    hint: "Resolved & closed tickets",
                },
            ]}
        />
    );
}

/** The table. Its tab, filters, search and page live in the URL. */
function TicketQueue() {
    const params = useTableParams<typeof FILTERS, TicketTab>({
        prefix: "tickets",
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });
    const status = TABS.find(tab => tab.value === params.tab)?.status;
    const { level, agent, search } = params.filters;
    const searchBox = useUrlSearch(search, next =>
        params.setFilters({ search: next }),
    );
    const query = useQuery(
        supportQueries.tickets({
            ...(status ? { status } : {}),
            ...(level ? { level } : {}),
            ...(search ? { search } : {}),
            ...(agent ? { agentId: agent } : {}),
            page: params.page - 1,
            size: PAGE_SIZE,
        }),
    );

    const totalPages = query.data?.totalPages;
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);

    return (
        <section
            aria-label="Support tickets"
            className="border-border bg-card flex flex-col rounded-xl border pt-5 pb-4 shadow-sm"
        >
            {isAccessDenied(query.error) ? (
                <AccessDeniedState />
            ) : (
                <SegmentTabs
                    label="Ticket status"
                    tabs={TABS}
                    value={params.tab}
                    onValueChange={params.setTab}
                    // On a phone the tabs scroll in their strip.
                    className="px-6 **:data-[slot=tabs-list]:max-w-full **:data-[slot=tabs-list]:justify-start **:data-[slot=tabs-list]:overflow-x-auto **:data-[slot=tabs-list]:overflow-y-hidden **:data-[slot=tabs-trigger]:focus-visible:-outline-offset-2"
                    actions={
                        <div className="flex flex-wrap items-start gap-2 **:data-[slot=input]:h-11 *:data-[slot=table-search]:w-full sm:*:data-[slot=table-search]:w-60">
                            <TableSearch
                                label="Search tickets"
                                placeholder="Search tickets"
                                value={searchBox.draft}
                                onChange={searchBox.onChange}
                            />
                            <AgentSelect
                                value={agent}
                                onChange={next =>
                                    params.setFilters({ agent: next })
                                }
                            />
                            <LevelSelect
                                value={level}
                                onChange={next =>
                                    params.setFilters({ level: next })
                                }
                            />
                        </div>
                    }
                >
                    <DataTable
                        {...params.tableProps}
                        onClearFilters={() => {
                            searchBox.clear();
                            void params.clearAll();
                        }}
                        embedded
                        className="-mx-6"
                        label="Support tickets"
                        columns={COLUMNS}
                        data={query.data?.items ?? []}
                        getRowId={ticket => ticket.id}
                        getRowHref={ticket =>
                            `/support/${encodeURIComponent(ticket.id)}`
                        }
                        getRowLabel={ticket =>
                            [ticket.reference, plainWords(ticket.issueType)]
                                .filter(Boolean)
                                .join(", ")
                        }
                        totalPages={totalPages ?? 0}
                        pageSize={PAGE_SIZE}
                        alwaysShowPagination
                        status={toTableStatus(query)}
                        onRetry={() => void query.refetch()}
                        empty={{
                            icon: HeadsetIcon,
                            title: "No support ticket yet",
                            text: "Support tickets will appear here when users submit requests for assistance.",
                        }}
                    />
                </SegmentTabs>
            )}
        </section>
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

const ALL_AGENTS = "all";

/** "All agents" or one active admin. A link may name one who has left. */
function AgentSelect({
    value,
    onChange,
}: {
    value: string | null;
    onChange: (agentId: string | null) => void;
}) {
    const hintId = React.useId();
    const agents = useQuery(pickersQueries.options("admins"));
    const list = agents.data ?? [];
    const failed = agents.isError && !agents.data;
    const options = [
        { value: ALL_AGENTS, label: "All agents" },
        ...(value && !list.some(({ id }) => id === value)
            ? [
                  {
                      value,
                      label: agents.isPending ? "Loading…" : "Unknown agent",
                  },
              ]
            : []),
        ...list.map(({ id, name }) => ({ value: id, label: name })),
    ];
    const labelOf = (v: unknown) =>
        options.find(option => option.value === v)?.label ?? "";

    return (
        <div className="flex w-full flex-col gap-1 sm:w-48">
            <Select
                value={value ?? ALL_AGENTS}
                onValueChange={next => {
                    if (typeof next !== "string") return;
                    onChange(next === ALL_AGENTS ? null : next);
                }}
            >
                <SelectTrigger
                    aria-label="Assigned agent"
                    aria-describedby={failed ? hintId : undefined}
                    className="h-11 w-full"
                >
                    <SelectValue>{labelOf}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                    {options.map(option => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            {failed && (
                <p id={hintId} className="text-danger text-sm">
                    We could not load the agents.
                </p>
            )}
        </div>
    );
}

function QueueFallback() {
    return (
        <div aria-busy="true">
            <span role="status" className="sr-only">
                Loading support tickets
            </span>
            <Skeleton className="h-96 w-full" />
        </div>
    );
}
