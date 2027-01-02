"use client";

import * as React from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import {
    DataTable,
    Pagination,
    SegmentTabs,
    TableSearch,
    toTableStatus,
    type DataTableColumn,
    type DataTableProps,
    type SegmentTab,
    type useTableSearch,
} from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    type MetricCardProps,
} from "@/components/patterns/page";
import {
    AccessDeniedState,
    EmptyState,
    ErrorState,
    NoResults,
    ProgressBar,
    QueryErrorState,
} from "@/components/patterns/states";
import { Skeleton } from "@/components/ui/skeleton";
import { LIST_PAGE_SIZE } from "@/features/clinical/rules";
import { isAccessDenied } from "@/lib/api/errors";
import type { Page } from "@/lib/api/types";

/** A list tab, and the `status` the API knows it by. None on "All". */
export type ClinicalTab<Status extends string> = SegmentTab<string> & {
    status?: Status;
};

export const tabValues = (tabs: readonly { value: string }[]) =>
    tabs.map(({ value }) => value);

/** What the API needs from the page's address and search box. */
export const listParams = <Status extends string>(
    tabs: readonly ClinicalTab<Status>[],
    { tab, page }: { tab: string; page: number },
    search: string,
    size = LIST_PAGE_SIZE,
) => {
    const status = tabs.find(({ value }) => value === tab)?.status;
    return {
        ...(status ? { status } : {}),
        ...(search ? { search } : {}),
        page: page - 1,
        size,
    };
};

export type Figure<Summary> = {
    label: string;
    /** Missing reads "Not available", never 0. */
    value: (summary: Summary) => number | null | undefined;
    format?: MetricCardProps["format"];
    hint?: string | ((summary: Summary) => string);
    /** A word after the figure, as in "8 courses". */
    unit?: (summary: Summary) => string;
    /** Type and size overrides, for a Figma card that differs from the kit. */
    card?: Pick<MetricCardProps, "digits" | "className" | "labelClassName">;
    /** Where the whole card links to. */
    href?: string;
    /** What the whole card does in place of a link. Needs a hint. */
    onClick?: () => void;
};

/**
 * A list's table status. A failed refresh keeps the rows, and RefreshNotice
 * says so. The busy bar marks a new page or search, not the silent refresh.
 */
export const listStatus = (query: UseQueryResult<unknown>) =>
    toTableStatus({
        ...query,
        isError: query.isError && query.data === undefined,
        isFetching:
            query.isFetching &&
            (query.isPlaceholderData || query.data === undefined),
    });

/**
 * The three or four figures. A failed refresh keeps the ones already shown, unless
 * access was taken away.
 */
export function ClinicalFigures<Summary>({
    label,
    query,
    figures,
}: {
    /** Names the figures, such as "incident figures". */
    label: string;
    query: UseQueryResult<Summary>;
    figures: readonly Figure<Summary>[];
}) {
    const { data, error } = query;
    if (error && (!data || isAccessDenied(error)))
        return (
            <section
                aria-label={label}
                className="border-border bg-card rounded-xl border"
            >
                <QueryErrorState
                    error={error}
                    onRetry={() => void query.refetch()}
                    title={`Could not load the ${label}`}
                    className="py-8"
                />
            </section>
        );
    return (
        <MetricGroup
            className={figures.length === 4 ? "lg:grid-cols-4" : undefined}
        >
            {figures.map(figure => (
                <MetricCard
                    {...figure.card}
                    key={figure.label}
                    label={figure.label}
                    format={figure.format}
                    unit={data && figure.unit?.(data)}
                    hint={
                        typeof figure.hint !== "function"
                            ? figure.hint
                            : data && figure.hint(data)
                    }
                    hintHref={figure.href}
                    onHintClick={figure.onClick}
                    loading={query.isPending}
                    value={data ? (figure.value(data) ?? null) : null}
                />
            ))}
        </MetricGroup>
    );
}

/** The parts of `useTableParams` a list needs, whatever its filters are. */
type ListState = {
    page: number;
    tab: string;
    setPage: (page: number) => unknown;
    setTab: (tab: string) => unknown;
    clampPage: (totalPages: number) => void;
    clearAll: () => unknown;
    hasActiveFilters: boolean;
    viewKey: string;
};

/**
 * The card every clinical list sits in: tabs, search and filters on top, then
 * the rows as a table or as cards, then the paging row. The API filters and
 * pages; the tab, filters and page live in the URL, the search text does not.
 */
export function ClinicalList<Row extends object>({
    label,
    query,
    params,
    search,
    searchPlaceholder,
    tabs,
    tabsLabel = `${label} status`,
    filters,
    note,
    columns,
    renderCard,
    getRowId,
    getRowHref,
    empty,
    pageSize = LIST_PAGE_SIZE,
}: {
    /** The list's accessible name, such as "Incidents". */
    label: string;
    query: UseQueryResult<Page<Row>>;
    params: ListState;
    search: ReturnType<typeof useTableSearch>;
    searchPlaceholder: string;
    tabs: readonly SegmentTab<string>[];
    /** Names the tabs when they are not statuses, such as "Staff role". */
    tabsLabel?: string;
    /** The Filters button, when the API has any filters for this list. */
    filters?: React.ReactNode;
    /** A line above the rows, such as what the Blocked tab can hold. */
    note?: React.ReactNode;
    columns?: readonly DataTableColumn<Row>[];
    /** Shows the rows as a grid of cards instead. */
    renderCard?: (row: Row) => React.ReactNode;
    getRowId: (row: Row) => string;
    getRowHref?: (row: Row) => string;
    empty: DataTableProps<Row>["empty"];
    pageSize?: number;
}) {
    const totalPages = query.data?.totalPages;
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);

    const status = listStatus(query);
    const name = label.toLowerCase();
    const shared = {
        status,
        rows: query.data?.items ?? [],
        retry: () => void query.refetch(),
        filtered: params.hasActiveFilters || search.search !== "",
        clear: () => {
            search.clear();
            void params.clearAll();
        },
    };

    if (isAccessDenied(query.error))
        return (
            <section
                aria-label={label}
                className="border-border bg-card rounded-xl border"
            >
                <AccessDeniedState />
            </section>
        );

    return (
        <section
            // The table inside is a region named by the label itself.
            aria-label={renderCard ? label : `${label} list`}
            className="border-border bg-card flex flex-col rounded-xl border pt-6 pb-4 shadow-sm"
        >
            <SegmentTabs
                label={tabsLabel}
                tabs={tabs}
                value={params.tab}
                onValueChange={params.setTab}
                // On a phone the tabs scroll in their strip.
                className="px-6 **:data-[slot=tabs-list]:max-w-full **:data-[slot=tabs-list]:justify-start **:data-[slot=tabs-list]:overflow-x-auto **:data-[slot=tabs-list]:overflow-y-hidden **:data-[slot=tabs-trigger]:focus-visible:-outline-offset-2"
                actions={
                    <>
                        <TableSearch
                            label={`Search ${name}`}
                            placeholder={searchPlaceholder}
                            value={search.draft}
                            onChange={search.onChange}
                        />
                        {filters}
                    </>
                }
            >
                {note && (
                    <p className="text-subtle-foreground pb-4 text-sm">
                        {note}
                    </p>
                )}
                {renderCard ? (
                    <CardGrid
                        label={label}
                        {...shared}
                        empty={empty}
                        getRowId={getRowId}
                        renderCard={renderCard}
                        pageSize={pageSize}
                    >
                        <Pagination
                            page={params.page}
                            totalPages={totalPages ?? 0}
                            onPageChange={params.setPage}
                            label={`${label} pages`}
                            alwaysShow
                            className="pt-3"
                        />
                    </CardGrid>
                ) : (
                    <DataTable
                        embedded
                        className="-mx-6"
                        label={label}
                        columns={columns ?? []}
                        data={shared.rows}
                        getRowId={getRowId}
                        getRowHref={getRowHref}
                        page={params.page}
                        totalPages={totalPages ?? 0}
                        onPageChange={params.setPage}
                        pageSize={pageSize}
                        alwaysShowPagination
                        sort={null}
                        onSortChange={() => {}}
                        status={status}
                        onRetry={shared.retry}
                        empty={empty}
                        hasActiveFilters={shared.filtered}
                        onClearFilters={shared.clear}
                        viewKey={`${params.viewKey}|${search.search}`}
                    />
                )}
            </SegmentTabs>
        </section>
    );
}

/** The same states as `DataTable`, with each row as a card. */
function CardGrid<Row>({
    label,
    status,
    rows,
    retry,
    filtered,
    clear,
    empty,
    getRowId,
    renderCard,
    pageSize,
    children,
}: {
    label: string;
    status: ReturnType<typeof toTableStatus>;
    rows: readonly Row[];
    retry: () => void;
    filtered: boolean;
    clear: () => void;
    empty: DataTableProps<Row>["empty"];
    getRowId: (row: Row) => string;
    renderCard: (row: Row) => React.ReactNode;
    pageSize: number;
    /** The paging row. */
    children: React.ReactNode;
}) {
    const busy = status === "pending" || status === "fetching";
    const count = `${rows.length} ${rows.length === 1 ? "result" : "results"}`;
    return (
        <div
            aria-busy={busy || undefined}
            className="relative flex flex-col gap-3 pt-1"
        >
            {status === "fetching" && <ProgressBar />}
            <p role="status" className="sr-only">
                {busy ? `Loading ${label.toLowerCase()}` : count}
            </p>
            {status === "pending" ? (
                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: pageSize }, (_, index) => (
                        <Skeleton key={index} className="h-45 rounded-xl" />
                    ))}
                </div>
            ) : status === "error" ? (
                <ErrorState onRetry={retry} />
            ) : rows.length > 0 ? (
                <ul
                    aria-label={label}
                    className="grid gap-6 md:grid-cols-2 xl:grid-cols-3"
                >
                    {rows.map(row => (
                        <li key={getRowId(row)} className="flex min-w-0">
                            {renderCard(row)}
                        </li>
                    ))}
                </ul>
            ) : filtered ? (
                <NoResults onClearFilters={clear} />
            ) : (
                <EmptyState {...empty} />
            )}
            {children}
        </div>
    );
}

/**
 * The part of a list page that reads the URL, which Next.js needs inside a
 * Suspense boundary.
 */
export function ListBoundary({
    label,
    children,
}: {
    /** What is loading, such as "incidents". */
    label: string;
    children: React.ReactNode;
}) {
    return (
        <React.Suspense
            fallback={
                <div aria-busy="true" className="flex flex-col gap-8">
                    <span role="status" className="sr-only">
                        {`Loading ${label}`}
                    </span>
                    <Skeleton className="h-32 w-full rounded-xl" />
                    <Skeleton className="h-96 w-full rounded-xl" />
                </div>
            }
        >
            <div className="flex flex-col gap-8">{children}</div>
        </React.Suspense>
    );
}
