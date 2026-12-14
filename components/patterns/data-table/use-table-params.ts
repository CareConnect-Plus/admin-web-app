"use client";

import * as React from "react";
import {
    createParser,
    parseAsStringLiteral,
    useQueryStates,
    type ParserBuilder,
} from "nuqs";

import type { FilterValue, TableFilter } from "./table-filters";

export type SortDirection = "asc" | "desc";
export type SortState = { field: string; direction: SortDirection };

type Filters = Record<string, TableFilter<unknown>>;

export type FilterValues<F extends Filters> = {
    [K in keyof F]: FilterValue<F[K]>;
};

export type TableParamsConfig<
    F extends Filters,
    Tab extends string = string,
> = {
    /** Prefix for the URL keys, so two tables on one page never collide. */
    prefix?: string;
    /** Segment tabs, such as ["all", "active", "inactive"]. */
    tabs?: readonly Tab[];
    /** Defaults to the first tab. */
    defaultTab?: NoInfer<Tab>;
    /** Taken from the columns with `sortableFieldsOf(columns)`. */
    sortableFields: readonly string[];
    defaultSort?: SortState;
    /** Built with `tableFilter.*` only. */
    filters?: F;
    /**
     * Extra URL keys this table owns, so a screen can read and reset them in
     * the same update as the tab and filters. Not filters: they never count
     * towards `activeFilterCount`.
     */
    extra?: Record<string, unknown>;
};

const sortEq = (a: SortState, b: SortState) =>
    a.field === b.field && a.direction === b.direction;

/** `field.asc` or `field.desc`, split on the last dot. Unknown fields fall back to the default. */
function sortParser(sortableFields: readonly string[]) {
    return createParser<SortState>({
        parse(query) {
            const dot = query.lastIndexOf(".");
            if (dot <= 0) return null;
            const field = query.slice(0, dot);
            const direction = query.slice(dot + 1);
            if (direction !== "asc" && direction !== "desc") return null;
            if (!sortableFields.includes(field)) return null;
            return { field, direction };
        },
        serialize(value) {
            return `${value.field}.${value.direction}`;
        },
        eq: sortEq,
    });
}

/** A positive whole number. Anything else ("abc", "0", "-2") falls back to page 1. */
const pageParser = createParser<number>({
    parse(query) {
        if (!/^\d+$/.test(query)) return null;
        const page = Number(query);
        return Number.isSafeInteger(page) && page >= 1 ? page : null;
    },
    serialize(value) {
        return String(value);
    },
});

/**
 * Page, sort, segment tab and filters, kept in the URL search params.
 *
 * - Every change replaces the history entry (Back leaves the list).
 * - Changing the tab, the sort or a filter resets the page to 1 in the same
 *   URL update, so it is one URL change and one fetch.
 * - Missing or invalid params fall back to their defaults.
 * - Call `clampPage(totalPages)` once the list response arrives; a page above
 *   the last one is replaced in the URL.
 *
 * Screens that use this render the table inside a <Suspense> boundary with
 * the table skeleton as the fallback.
 */
export function useTableParams<
    F extends Filters = Filters,
    Tab extends string = string,
>(config: TableParamsConfig<F, Tab>) {
    const {
        prefix,
        tabs,
        sortableFields,
        defaultSort,
        filters = {} as F,
        extra = {} as Record<string, unknown>,
    } = config;
    const defaultTab = (config.defaultTab ?? tabs?.[0] ?? null) as Tab | null;

    // The config is static per screen; build the key map once.
    const [{ keyMap, urlKeys, filterKeys, extraKeys }] = React.useState(() => {
        const filterKeys = Object.keys(filters) as (keyof F & string)[];
        const extraKeys = Object.keys(extra);
        const map: Record<string, ParserBuilder<unknown>> = {
            page: pageParser.withDefault(1) as ParserBuilder<unknown>,
            sort: (defaultSort
                ? sortParser(sortableFields).withDefault(defaultSort)
                : sortParser(sortableFields)) as ParserBuilder<unknown>,
        };
        if (tabs && defaultTab) {
            map.tab = parseAsStringLiteral(tabs).withDefault(
                defaultTab,
            ) as ParserBuilder<unknown>;
        }
        for (const key of filterKeys) {
            map[`f_${key}`] = filters[key].parser as ParserBuilder<unknown>;
        }
        for (const key of extraKeys) {
            map[key] = extra[key] as ParserBuilder<unknown>;
        }
        const urlKeys: Record<string, string> = {};
        for (const key of Object.keys(map)) {
            const plain = key.startsWith("f_") ? key.slice(2) : key;
            urlKeys[key] = prefix ? `${prefix}_${plain}` : plain;
        }
        return { keyMap: map, urlKeys, filterKeys, extraKeys };
    });

    const [state, setState] = useQueryStates(keyMap, {
        history: "replace",
        urlKeys,
    });

    const page = state.page as number;
    const sort = (state.sort as SortState | null) ?? null;
    const tab = (state.tab as Tab | undefined) ?? defaultTab;

    const filterValues = {} as FilterValues<F>;
    const defaultFilters = {} as FilterValues<F>;
    let activeFilterCount = 0;
    for (const key of filterKeys) {
        const filter = filters[key];
        const value = (state[`f_${key}`] ??
            filter.defaultValue) as FilterValues<F>[typeof key];
        filterValues[key] = value;
        defaultFilters[key] =
            filter.defaultValue as FilterValues<F>[typeof key];
        if (filter.isActive(value)) activeFilterCount += 1;
    }

    const extraValues: Record<string, unknown> = {};
    for (const key of extraKeys) extraValues[key] = state[key];

    const toFilterUpdate = (values: Partial<FilterValues<F>>) => {
        const update: Record<string, unknown> = {};
        for (const key of filterKeys) {
            if (!(key in values)) continue;
            const value = values[key];
            // null clears the param; so does a value equal to "off".
            update[`f_${key}`] =
                value === undefined || !filters[key].isActive(value)
                    ? null
                    : value;
        }
        return update;
    };

    const setPage = (next: number) =>
        setState({ page: next <= 1 ? null : next });

    /** null returns to the default sort. Resets the page. */
    const setSort = (next: SortState | null) =>
        setState({ sort: next, page: null });

    /** Resets the page. */
    const setTab = (next: Tab) => setState({ tab: next, page: null });

    /** Writes the given filters (others unchanged). Resets the page. */
    const setFilters = (values: Partial<FilterValues<F>>) =>
        setState({ ...toFilterUpdate(values), page: null });

    /**
     * The tab and some filters together, in one URL update and one fetch,
     * for screens where a filter implies a tab. Resets the page.
     */
    const setView = (view: { tab?: Tab; filters?: Partial<FilterValues<F>> }) =>
        setState({
            ...(view.filters ? toFilterUpdate(view.filters) : {}),
            ...(tabs && view.tab !== undefined ? { tab: view.tab } : {}),
            page: null,
        });

    /** Writes the extra keys (others unchanged). Resets the page. */
    const setExtra = (values: Record<string, unknown>) =>
        setState({ ...values, page: null });

    /** Every filter back to its default. Resets the page. */
    const resetFilters = () =>
        setState({ ...toFilterUpdate(defaultFilters), page: null });

    /** Filters, tab and extra keys back to their defaults: "Clear filters". */
    const clearAll = () =>
        setState({
            ...toFilterUpdate(defaultFilters),
            ...(tabs ? { tab: null } : {}),
            ...Object.fromEntries(extraKeys.map(key => [key, null])),
            page: null,
        });

    /** Call when the list response arrives. Replaces a page beyond the last one. */
    const clampPage = (totalPages: number) => {
        const last = Math.max(totalPages, 1);
        if (page > last) void setState({ page: last <= 1 ? null : last });
    };

    const hasActiveFilters =
        activeFilterCount > 0 || (defaultTab !== null && tab !== defaultTab);

    /** Changes whenever tab or filters change. DataTable clears selection on it. */
    const viewKey = JSON.stringify([tab, filterValues]);

    return {
        page,
        sort,
        tab: tab as Tab,
        filters: filterValues,
        defaultFilters,
        defaultSort: defaultSort ?? null,
        setPage,
        setSort,
        setTab,
        setFilters,
        setView,
        setExtra,
        extra: extraValues,
        resetFilters,
        clearAll,
        clampPage,
        activeFilterCount,
        hasActiveFilters,
        viewKey,
        /** Spread onto <DataTable>: the URL bound parts of its props. */
        tableProps: {
            page,
            sort,
            defaultSort: defaultSort ?? null,
            onPageChange: setPage,
            onSortChange: setSort,
            hasActiveFilters,
            onClearFilters: clearAll,
            viewKey,
        },
    };
}

export type TableParams<
    F extends Filters = Filters,
    Tab extends string = string,
> = ReturnType<typeof useTableParams<F, Tab>>;
