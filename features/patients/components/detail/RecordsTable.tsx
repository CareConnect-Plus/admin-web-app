"use client";

import * as React from "react";

import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
import {
    DataTable,
    FiltersPopover,
    SegmentTabs,
    tableFilter,
    useTableParams,
    type DataTableColumn,
    type DataTableProps,
} from "@/components/patterns/data-table";
import { cn } from "@/lib/utils";

const ALL = [{ value: "all", label: "All" }];
const PAGE_SIZE = 6; // as the Figma eMAR table

/**
 * The table card on the visit history, eMAR and family tabs: status tabs with an
 * optional carer filter, or a heading, then the rows. STUB: rows are filtered and paged here
 * until the endpoints do it.
 */
export function RecordsTable<Row>({
    prefix,
    label,
    tabs = ALL,
    heading,
    rows,
    columns,
    getRowId,
    statusOf = () => "",
    carerOf,
    actions,
    empty,
}: {
    /** Keeps this table's page, tab and filters apart from the others in the URL. */
    prefix: string;
    label: string;
    /** The first tab is "All". The rest match a row's status. */
    tabs?: readonly { value: string; label: string }[];
    /** A title and text in place of the tabs. */
    heading?: { title: string; text: string };
    rows: readonly Row[];
    columns: readonly DataTableColumn<Row>[];
    getRowId: (row: Row) => string;
    statusOf?: (row: Row) => string;
    /** Adds a Filters button for the carers. */
    carerOf?: (row: Row) => string | null;
    actions?: React.ReactNode;
    empty: DataTableProps<Row>["empty"];
}) {
    const headingId = React.useId();
    const carers = [
        ...new Set(carerOf ? rows.flatMap(row => carerOf(row) ?? []) : []),
    ].sort();
    // The URL holds the carer's place in the list, never their name.
    const keys = carers.map((_, index) => String(index));
    const params = useTableParams({
        prefix,
        tabs: tabs.map(tab => tab.value),
        sortableFields: [],
        filters: { carer: tableFilter.manyOf(keys) },
    });
    const picked = params.filters.carer.map(key => carers[Number(key)]);
    const visible = rows.filter(
        row =>
            (params.tab === tabs[0].value ||
                statusOf(row).toLowerCase() === params.tab) &&
            (picked.length === 0 || picked.includes(carerOf?.(row) ?? "")),
    );

    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    const table = (
        <DataTable
            embedded
            className={cn(!heading && "-mx-6", "[&_td]:h-18 [&_td]:text-base")}
            label={label}
            columns={columns}
            data={visible.slice(start, start + PAGE_SIZE)}
            getRowId={getRowId}
            page={params.page}
            totalPages={totalPages}
            onPageChange={params.setPage}
            pageSize={PAGE_SIZE}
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
                actions={
                    actions ?? (
                        <FiltersPopover
                            values={params.filters}
                            defaults={params.defaultFilters}
                            activeCount={params.activeFilterCount}
                            onApply={params.setFilters}
                        >
                            {formik => (
                                <CheckboxGroupField
                                    label="Carer"
                                    options={carers.map((name, index) => ({
                                        value: String(index),
                                        label: name,
                                    }))}
                                    field={formik.getFieldProps("carer")}
                                    meta={formik.getFieldMeta("carer")}
                                    helpers={formik.getFieldHelpers("carer")}
                                />
                            )}
                        </FiltersPopover>
                    )
                }
            >
                {table}
            </SegmentTabs>
        </div>
    );
}

/** The first column's darker text. */
export function KeyCell({ children }: { children: string }) {
    return (
        <span className="text-foreground font-medium whitespace-nowrap">
            {children}
        </span>
    );
}
