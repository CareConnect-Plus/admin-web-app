"use client";

import * as React from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import {
    DataTable,
    SegmentTabs,
    toTableStatus,
    useTableParams,
    type DataTableColumn,
    type DataTableProps,
} from "@/components/patterns/data-table";
import type { Page } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const ALL = [{ value: "all", label: "All" }];
const PAGE_SIZE = 6; // as the Figma eMAR table

/** This table's tab and page, kept in the URL apart from the other tables'. */
export function useRecordParams(
    prefix: string,
    tabs: readonly { value: string; label: string }[] = ALL,
) {
    const params = useTableParams({
        prefix,
        tabs: tabs.map(tab => tab.value),
        sortableFields: [],
    });
    return {
        ...params,
        tabs,
        /** The API's own paging and status, for a table it pages. */
        request: {
            ...(params.tab === tabs[0].value
                ? {}
                : { status: params.tab.toUpperCase() }),
            page: params.page - 1,
            size: PAGE_SIZE,
        },
    };
}

/**
 * The table card on the visit history, eMAR and family tabs: status tabs, or a
 * heading, then the rows. Give it a page from the API, or a whole list to page
 * here when the endpoint sends everything.
 */
export function RecordsTable<Row>({
    params,
    query,
    label,
    heading,
    columns,
    getRowId,
    statusOf = () => "",
    actions,
    empty,
}: {
    params: ReturnType<typeof useRecordParams>;
    query: UseQueryResult<Page<Row> | Row[]>;
    label: string;
    /** A title and text in place of the tabs. */
    heading?: { title: string; text: string };
    columns: readonly DataTableColumn<Row>[];
    getRowId: (row: Row) => string;
    /** Matches a tab, for a whole list. */
    statusOf?: (row: Row) => string;
    actions?: React.ReactNode;
    empty: DataTableProps<Row>["empty"];
}) {
    const headingId = React.useId();
    const { tabs } = params;
    const { data } = query;
    let rows: Row[] = [];
    let totalPages = 0;
    if (Array.isArray(data)) {
        const visible = data.filter(
            row =>
                params.tab === tabs[0].value ||
                statusOf(row).toLowerCase() === params.tab,
        );
        const start = (params.page - 1) * PAGE_SIZE;
        rows = visible.slice(start, start + PAGE_SIZE);
        totalPages = Math.ceil(visible.length / PAGE_SIZE);
    } else if (data) {
        rows = data.items;
        totalPages = data.totalPages;
    }

    const loaded = data !== undefined;
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (loaded) clamp(totalPages);
    }, [loaded, totalPages]);

    const table = (
        <DataTable
            embedded
            className={cn(!heading && "-mx-6", "[&_td]:h-18 [&_td]:text-base")}
            label={label}
            columns={columns}
            data={rows}
            getRowId={getRowId}
            page={params.page}
            totalPages={totalPages}
            onPageChange={params.setPage}
            pageSize={PAGE_SIZE}
            alwaysShowPagination
            sort={null}
            onSortChange={() => {}}
            status={toTableStatus(query)}
            onRetry={() => void query.refetch()}
            empty={empty}
            hasActiveFilters={params.hasActiveFilters}
            onClearFilters={params.clearAll}
            viewKey={params.viewKey}
        />
    );
    const card =
        "border-border bg-card flex flex-col rounded-xl border pt-6 pb-4";
    if (heading)
        return (
            <section aria-labelledby={headingId} className={cn(card, "gap-5")}>
                <div className="flex flex-col gap-0.5 px-6">
                    <h2
                        id={headingId}
                        className="text-foreground text-lg leading-[normal] font-bold"
                    >
                        {heading.title}
                    </h2>
                    <p className="text-muted-foreground text-base leading-[normal]">
                        {heading.text}
                    </p>
                </div>
                {table}
            </section>
        );

    return (
        <div className={card}>
            <SegmentTabs
                label={`${label} status`}
                tabs={tabs}
                value={params.tab}
                onValueChange={params.setTab}
                className="px-6 max-sm:**:data-[slot=tabs-trigger]:px-2"
                actions={actions}
            >
                {table}
            </SegmentTabs>
        </div>
    );
}

/** The first column's darker text. */
export function KeyCell({ children }: { children: React.ReactNode }) {
    return (
        <span className="text-foreground font-medium whitespace-nowrap">
            {children}
        </span>
    );
}
