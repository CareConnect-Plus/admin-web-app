"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import {
    DataTable,
    Pagination,
    SegmentTabs,
    TableSearch,
    toTableStatus,
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { AccessDeniedState, EmptyState } from "@/components/patterns/states";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { RenewalTab } from "@/features/renewals/api/renewalsApi";
import { renewalsQueries } from "@/features/renewals/api/renewalsQueries";
import { CalendarAltSolidIcon } from "@/features/renewals/icons";
import {
    PAYMENT_STATUS,
    RENEWAL_METHOD_LABEL,
    SUBSCRIPTION_STATUS,
} from "@/features/renewals/status";
import type { RenewalRow } from "@/features/renewals/types";
import { isAccessDenied } from "@/lib/api/errors";
import { formatDate } from "@/lib/format";

/** Five rows per page, as in the Figma. */
const PAGE_SIZE = 5;

/** `tab` is the API's name for it. The API decides which rows each one holds. */
const TABS = [
    { value: "all", label: "All", tab: "ALL" },
    { value: "active", label: "Active", tab: "ACTIVE" },
    { value: "pending", label: "Pending", tab: "PENDING" },
    { value: "overdue", label: "Overdue", tab: "OVERDUE" },
    { value: "expiring-soon", label: "Expiring soon", tab: "EXPIRING_SOON" },
] as const satisfies readonly {
    value: string;
    label: string;
    tab: RenewalTab;
}[];

type TabValue = (typeof TABS)[number]["value"];

/** The Figma sets this table's cells at 16px. */
function CellText({ children }: { children: React.ReactNode }) {
    return <span className="block text-base leading-[normal]">{children}</span>;
}

/**
 * The Figma's tabs fill their 36px track, with 12px sides and semibold text. On
 * a phone they scroll inside the card. The track clips, so the focus outline
 * sits 3px inside: each tab is 1px taller than the track at both ends.
 */
const FIGMA_TABS =
    "[&_[data-slot=tabs-list]]:h-9! [&_[data-slot=tabs-list]]:max-w-full [&_[data-slot=tabs-list]]:justify-start [&_[data-slot=tabs-list]]:overflow-x-auto [&_[data-slot=tabs-list]]:overflow-y-hidden [&_[data-slot=tabs-list]]:p-0 [&_[data-slot=tabs-trigger]]:-my-px [&_[data-slot=tabs-trigger]]:h-9 [&_[data-slot=tabs-trigger]]:px-2.75 [&_[data-slot=tabs-trigger]]:font-semibold [&_[data-slot=tabs-trigger]]:focus-visible:-outline-offset-3";

const missing = (
    <>
        <span aria-hidden="true">–</span>
        <span className="sr-only">Not available</span>
    </>
);

/** 14px headers. With the table's borders, 42px makes the Figma's 44px header. */
const CELL = "h-10.5 text-sm";

/** One line per cell, so the name column gives way first. */
const NOWRAP = `${CELL} whitespace-nowrap`;

const COLUMNS: DataTableColumn<RenewalRow>[] = [
    {
        id: "organization",
        header: "Organization",
        cell: row => (
            <span className="block text-base leading-5.25 font-medium">
                {row.name}
            </span>
        ),
        secondary: row => (
            <span className="block leading-4.5">{row.reference}</span>
        ),
        className: `${CELL} w-full min-w-50`,
    },
    {
        id: "plan",
        header: "Plan",
        cell: row => <CellText>{row.planName ?? missing}</CellText>,
        className: `${NOWRAP} min-w-40.25`,
    },
    {
        id: "renewalMethod",
        header: "Renewal Method",
        cell: row => (
            <CellText>
                {row.renewalMethod
                    ? RENEWAL_METHOD_LABEL[row.renewalMethod]
                    : missing}
            </CellText>
        ),
        className: NOWRAP,
    },
    {
        id: "renewalDate",
        header: "Renewal Date",
        cell: row => (
            <CellText>
                {row.renewalDate ? formatDate(row.renewalDate) : missing}
            </CellText>
        ),
        className: `${NOWRAP} min-w-36.75`,
    },
    {
        id: "paymentStatus",
        header: "Payment Status",
        cell: row => (
            <StatusBadge {...PAYMENT_STATUS[row.paymentStatus ?? "NOT_SET"]} />
        ),
        className: NOWRAP,
    },
    {
        id: "subscriptionStatus",
        header: "Subscription Status",
        cell: row => (
            <StatusBadge
                {...SUBSCRIPTION_STATUS[row.subscriptionStatus ?? "NOT_SET"]}
            />
        ),
        className: NOWRAP,
    },
];

function StatusBadge({
    label,
    tone,
}: (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS]) {
    return (
        <Badge tone={tone} dot className="font-semibold">
            {label}
        </Badge>
    );
}

/** The renewals card: tabs, search and the table. */
export function RenewalsPanel() {
    return (
        // The padding is 23px and 15px because the Figma's includes the border.
        <section
            aria-label="Subscription renewals"
            className="border-border bg-card rounded-xl border p-5.75 pb-3.75"
        >
            <React.Suspense fallback={<TableFallback />}>
                <RenewalsTable />
            </React.Suspense>
        </section>
    );
}

/**
 * Reads tab and page from the URL, so it sits inside Suspense. The API filters,
 * sorts and pages. It takes no plan or renewal method, so the Figma's Filters
 * button is a search box here (spec 0021).
 */
function RenewalsTable() {
    const params = useTableParams<Record<never, never>, TabValue>({
        tabs: TABS.map(({ value }) => value),
        sortableFields: [],
    });
    const { draft, search, onChange, clear } = useTableSearch(params);
    const query = useQuery(
        renewalsQueries.list({
            tab: TABS.find(({ value }) => value === params.tab)?.tab ?? "ALL",
            ...(search ? { search } : {}),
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

    // A failed refresh keeps the rows already shown, as the figures do. The
    // busy bar marks a new page, not the silent refresh.
    const status = toTableStatus({
        ...query,
        isError: query.isError && query.data === undefined,
        isFetching:
            query.isFetching &&
            (query.isPlaceholderData || query.data === undefined),
    });
    const none =
        query.data?.totalItems === 0 &&
        !query.isPlaceholderData && // Those may be the last search's rows.
        !params.hasActiveFilters &&
        !search;

    if (query.isError && isAccessDenied(query.error))
        return <AccessDeniedState />;

    return (
        <SegmentTabs
            label="Renewal status"
            tabs={TABS}
            value={params.tab}
            onValueChange={params.setTab}
            className={FIGMA_TABS}
            actions={
                // ASSUMED: what the API's search looks at.
                <TableSearch
                    label="Search renewals"
                    placeholder="Search by name or tenant ID"
                    value={draft}
                    onChange={onChange}
                />
            }
        >
            {none ? (
                <NoRenewals />
            ) : (
                <DataTable
                    {...params.tableProps}
                    embedded
                    className="-mx-5.75"
                    label="Subscription renewals"
                    columns={COLUMNS}
                    data={query.data?.items ?? []}
                    getRowId={row => row.id}
                    totalPages={totalPages ?? 0}
                    pageSize={PAGE_SIZE}
                    alwaysShowPagination
                    status={status}
                    onRetry={() => void query.refetch()}
                    empty={{
                        icon: CalendarAltSolidIcon,
                        title: "No subscription renewals yet",
                    }}
                    hasActiveFilters={params.hasActiveFilters || search !== ""}
                    onClearFilters={() => {
                        clear();
                        void params.clearAll();
                    }}
                    viewKey={`${params.viewKey}|${search}`}
                />
            )}
        </SegmentTabs>
    );
}

/** No renewal exists at all: the Figma draws it without the table's borders. */
function NoRenewals() {
    return (
        <>
            <EmptyState
                size="panel"
                icon={CalendarAltSolidIcon}
                title="No subscription renewals yet"
                text="Tenant subscription renewal records will appear here once subscriptions have been assigned and renewal dates are set."
                className="min-h-101"
            />
            <Pagination
                page={1}
                totalPages={1}
                onPageChange={() => {}}
                label="Subscription renewals pages"
                alwaysShow
                className="pt-3"
            />
        </>
    );
}

function TableFallback() {
    return (
        <div aria-busy="true">
            <span role="status" className="sr-only">
                Loading subscription renewals
            </span>
            <Skeleton className="h-125 w-full" />
        </div>
    );
}
