"use client";

import * as React from "react";

import { DateRangeField } from "@/components/form/date-range-field";
import {
    DataTable,
    FiltersPopover,
    Pagination,
    SegmentTabs,
    tableFilter,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { EmptyState, NoResults } from "@/components/patterns/states";
import type { StateIcon } from "@/components/patterns/states/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { toIsoDate } from "@/lib/format";

export type FinanceTab<Row> = {
    value: string;
    label: string;
    /** Rows this tab shows. Leave out for "All". */
    match?: (row: Row) => boolean;
};

type FinanceTableProps<Row> = {
    /** The table's accessible name, such as "Earnings settlements". */
    label: string;
    /** URL key prefix, so tables never share page or tab params. */
    prefix: string;
    tabs: readonly FinanceTab<Row>[];
    /** Table columns. Leave out when `renderCard` lays the rows out as cards. */
    columns?: readonly DataTableColumn<Row>[];
    /**
     * Shows the rows as a grid of cards instead of a table (Payouts). Each card
     * should be a link to the record.
     */
    renderCard?: (row: Row) => React.ReactNode;
    rows: readonly Row[];
    getRowId: (row: Row) => string;
    getRowHref: (row: Row) => string;
    getRowLabel?: (row: Row) => string;
    /** The record date the Filters popover's date range applies to. */
    getDate: (row: Row) => string;
    /** Names the date range field, such as "Visit date". */
    dateLabel: string;
    empty: {
        icon: StateIcon;
        title: string;
        text?: React.ReactNode;
        action?: React.ReactNode;
    };
    pageSize?: number;
    /** Buttons left of Filters, such as "Export CSV". */
    toolbar?: React.ReactNode;
};

/**
 * The card every finance list sits in, as in the Figma: segment tabs and a
 * Filters button on top, the table flush below, then the paging row. Tab,
 * date range and page live in the URL.
 *
 * STUB: rows are filtered and paged here until each list has an endpoint;
 * then the query takes the tab, range and page instead.
 */
export function FinanceTable<Row>(props: FinanceTableProps<Row>) {
    return (
        <section
            aria-label={props.label}
            className="border-border bg-card flex flex-col rounded-xl border pt-6 pb-4 shadow-sm"
        >
            <React.Suspense fallback={<TableFallback label={props.label} />}>
                <FinanceTableBody {...props} />
            </React.Suspense>
        </section>
    );
}

const filters = { range: tableFilter.isoDateRange() };

function FinanceTableBody<Row>({
    label,
    prefix,
    tabs,
    columns,
    rows,
    getRowId,
    getRowHref,
    getRowLabel,
    getDate,
    dateLabel,
    empty,
    pageSize = 10,
    toolbar,
    renderCard,
}: FinanceTableProps<Row>) {
    const params = useTableParams({
        prefix,
        tabs: tabs.map(tab => tab.value),
        sortableFields: [],
        filters,
    });

    const activeTab = tabs.find(tab => tab.value === params.tab);
    const range = params.filters.range;
    const visible = rows.filter(row => {
        if (activeTab?.match && !activeTab.match(row)) return false;
        if (!range) return true;
        const day = toIsoDate(getDate(row));
        return day >= range.from && day <= range.to;
    });

    const totalPages = Math.ceil(visible.length / pageSize);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);

    const start = (params.page - 1) * pageSize;

    return (
        <SegmentTabs
            label={`${label} status`}
            tabs={tabs}
            value={params.tab}
            onValueChange={params.setTab}
            className="px-6"
            actions={
                <>
                    {toolbar}
                    <FiltersPopover
                        values={params.filters}
                        defaults={params.defaultFilters}
                        activeCount={params.activeFilterCount}
                        onApply={params.setFilters}
                        title={`Filter ${label.toLowerCase()}`}
                    >
                        {formik => (
                            <DateRangeField
                                label={dateLabel}
                                field={formik.getFieldProps("range")}
                                meta={formik.getFieldMeta("range")}
                                helpers={formik.getFieldHelpers("range")}
                            />
                        )}
                    </FiltersPopover>
                </>
            }
        >
            {renderCard ? (
                <div className="flex flex-col gap-3 pt-5">
                    <p role="status" className="sr-only">
                        {`${visible.length} ${visible.length === 1 ? "result" : "results"}`}
                    </p>
                    {visible.length === 0 ? (
                        params.hasActiveFilters ? (
                            <NoResults onClearFilters={params.clearAll} />
                        ) : (
                            <EmptyState {...empty} />
                        )
                    ) : (
                        <ul
                            aria-label={label}
                            className="grid gap-6 md:grid-cols-2 xl:grid-cols-3"
                        >
                            {visible.slice(start, start + pageSize).map(row => (
                                <li key={getRowId(row)} className="flex">
                                    {renderCard(row)}
                                </li>
                            ))}
                        </ul>
                    )}
                    <Pagination
                        page={params.page}
                        totalPages={totalPages}
                        onPageChange={params.setPage}
                        label={`${label} pages`}
                        alwaysShow
                        className="pt-3"
                    />
                </div>
            ) : (
                <DataTable
                    embedded
                    className="-mx-6"
                    label={label}
                    columns={columns ?? []}
                    data={visible.slice(start, start + pageSize)}
                    getRowId={getRowId}
                    getRowHref={getRowHref}
                    getRowLabel={getRowLabel}
                    page={params.page}
                    totalPages={totalPages}
                    onPageChange={params.setPage}
                    pageSize={pageSize}
                    alwaysShowPagination
                    sort={null}
                    onSortChange={() => {}}
                    status="success" // STUB: becomes toTableStatus(query)
                    onRetry={() => {}} // STUB: becomes the query's refetch
                    empty={empty}
                    hasActiveFilters={params.hasActiveFilters}
                    onClearFilters={params.clearAll}
                    viewKey={params.viewKey}
                />
            )}
        </SegmentTabs>
    );
}

function TableFallback({ label }: { label: string }) {
    return (
        <div aria-busy="true" className="flex flex-col gap-5 px-6">
            <span role="status" className="sr-only">
                {`Loading ${label.toLowerCase()}`}
            </span>
            <Skeleton className="h-9 w-80" />
            <Skeleton className="h-80 w-full" />
        </div>
    );
}
