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
import { EmptyState } from "@/components/patterns/states";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarAltSolidIcon } from "@/features/renewals/icons";
import {
    PAYMENT_STATUS,
    RENEWAL_METHOD_LABEL,
    SUBSCRIPTION_STATUS,
} from "@/features/renewals/status";
import type { RenewalRow } from "@/features/renewals/types";
import { formatDate, humanizeEnum } from "@/lib/format";

/** Five rows per page, as in the Figma. */
const PAGE_SIZE = 5;

type Tab = {
    value: string;
    label: string;
    match: (row: RenewalRow) => boolean;
};

// ASSUMED: which status each tab reads. The endpoint takes the tab by name.
const TABS = [
    { value: "all", label: "All", match: () => true },
    {
        value: "active",
        label: "Active",
        match: row => row.subscriptionStatus === "ACTIVE",
    },
    {
        value: "pending",
        label: "Pending",
        match: row => row.paymentStatus === "PENDING",
    },
    {
        value: "overdue",
        label: "Overdue",
        match: row => row.paymentStatus === "OVERDUE",
    },
    {
        value: "expiring-soon",
        label: "Expiring soon",
        match: row => row.subscriptionStatus === "EXPIRING_SOON",
    },
] as const satisfies readonly Tab[];

type RenewalTab = (typeof TABS)[number]["value"];

const PLAN_CODES = ["STARTER", "PROFESSIONAL", "ENTERPRISE", "LEGACY"] as const; // STUB: becomes the configured plans
const RENEWAL_METHODS = ["AUTO", "MANUAL"] as const;

const FILTERS = {
    plan: tableFilter.oneOf(PLAN_CODES),
    method: tableFilter.oneOf(RENEWAL_METHODS),
};

const PLAN_OPTIONS = PLAN_CODES.map(code => ({
    value: code,
    label: humanizeEnum(code),
}));

const METHOD_OPTIONS = RENEWAL_METHODS.map(method => ({
    value: method,
    label: RENEWAL_METHOD_LABEL[method],
}));

/** The Figma sets this table's cells at 16px. */
function CellText({ children }: { children: React.ReactNode }) {
    return <span className="block text-base leading-[normal]">{children}</span>;
}

/** The Figma's tabs fill their 36px track, with 12px sides and semibold text. */
const FIGMA_TABS =
    "[&_[data-slot=tabs-list]]:h-9! [&_[data-slot=tabs-list]]:p-0 [&_[data-slot=tabs-trigger]]:-my-px [&_[data-slot=tabs-trigger]]:h-9 [&_[data-slot=tabs-trigger]]:px-2.75 [&_[data-slot=tabs-trigger]]:font-semibold";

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

/** The renewals card: tabs, filters and the table. */
export function RenewalsPanel({ rows }: { rows: readonly RenewalRow[] }) {
    return (
        // The padding is 23px and 15px because the Figma's includes the border.
        <section
            aria-label="Subscription renewals"
            className="border-border bg-card rounded-xl border p-5.75 pb-3.75"
        >
            <React.Suspense fallback={<TableFallback />}>
                <RenewalsTable rows={rows} />
            </React.Suspense>
        </section>
    );
}

/**
 * Reads tab, filters and page from the URL, so it sits inside Suspense.
 *
 * STUB: rows are filtered and paged here; the endpoint takes `tab`, `page` and
 * `size` instead. It has no plan or renewal method parameter yet.
 */
function RenewalsTable({ rows }: { rows: readonly RenewalRow[] }) {
    const params = useTableParams<typeof FILTERS, RenewalTab>({
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });

    const tab = TABS.find(t => t.value === params.tab) ?? TABS[0];
    const { plan, method } = params.filters;
    const visible = rows.filter(
        row =>
            tab.match(row) &&
            (!plan || row.planCode === plan) &&
            (!method || row.renewalMethod === method),
    );

    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    return (
        <SegmentTabs
            label="Renewal status"
            tabs={TABS}
            value={params.tab}
            onValueChange={params.setTab}
            className={FIGMA_TABS}
            actions={
                <FiltersPopover
                    values={params.filters}
                    defaults={params.defaultFilters}
                    activeCount={params.activeFilterCount}
                    onApply={params.setFilters}
                >
                    {formik => (
                        <>
                            <SelectField
                                label="Plan"
                                placeholder="All plans"
                                options={PLAN_OPTIONS}
                                field={formik.getFieldProps("plan")}
                                meta={formik.getFieldMeta("plan")}
                                helpers={formik.getFieldHelpers("plan")}
                            />
                            <SelectField
                                label="Renewal method"
                                placeholder="All methods"
                                options={METHOD_OPTIONS}
                                field={formik.getFieldProps("method")}
                                meta={formik.getFieldMeta("method")}
                                helpers={formik.getFieldHelpers("method")}
                            />
                        </>
                    )}
                </FiltersPopover>
            }
        >
            {rows.length === 0 ? (
                <NoRenewals />
            ) : (
                <DataTable
                    {...params.tableProps}
                    embedded
                    className="-mx-5.75"
                    label="Subscription renewals"
                    columns={COLUMNS}
                    data={visible.slice(start, start + PAGE_SIZE)}
                    getRowId={row => row.id}
                    totalPages={totalPages}
                    pageSize={PAGE_SIZE}
                    alwaysShowPagination
                    status="success" // STUB: becomes toTableStatus(query)
                    onRetry={() => {}} // STUB: becomes the query's refetch
                    empty={{
                        icon: CalendarAltSolidIcon,
                        title: "No subscription renewals yet",
                    }}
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
