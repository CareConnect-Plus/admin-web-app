"use client";

import * as React from "react";
import { parseAsString } from "nuqs";

import {
    tableFilter,
    useTableParams,
    type FilterValues,
} from "@/components/patterns/data-table";
import {
    ENDED_STATUSES,
    SESSION_TAB_VALUES,
    STATUS_BY_TAB,
    type SessionTab,
} from "@/features/sessions/status";
import type { SessionListStatus } from "@/features/sessions/types";

/** The search box's limit (AC-5); spec follow up asks the backend for one. */
export const SESSION_SEARCH_MAX = 100;

const FILTERS = { endedStatus: tableFilter.oneOf(ENDED_STATUSES) };

export type SessionFilters = FilterValues<typeof FILTERS>;

/**
 * The session list's URL state (spec 0008 AC-2, AC-5, AC-6, AC-7): the tab,
 * the "Ended status" filter, the search `q` and the page, with the rules that
 * tie them together.
 *
 * - The status sent is the filter when set, else the tab's value.
 * - Applying an ended status also moves to Inactive, in one URL update;
 *   choosing All or Active clears it in the same update.
 * - A URL holding a non Inactive tab and the filter reads as Inactive and is
 *   rewritten to it.
 * - The search is its own key, never a filter, so the Filters count is the
 *   filter alone.
 */
export function useSessionListParams() {
    const table = useTableParams({
        tabs: SESSION_TAB_VALUES,
        sortableFields: [],
        filters: FILTERS,
        // `q` lives in the table's own URL state, so Clear filters resets it
        // in the same update as the tab and the filter.
        extra: { q: parseAsString.withDefault("") },
    });

    const endedStatus = table.filters.endedStatus;
    const urlTab = table.tab;
    const tab: SessionTab = endedStatus ? "inactive" : urlTab;
    const search = table.extra.q as string;
    const searchText = search.trim();

    const { setView } = table;
    // The setter is recreated on every render; an effect event keeps it out
    // of the dependency list, so the rewrite runs only when the URL disagrees.
    const normaliseTab = React.useEffectEvent(() =>
        setView({ tab: "inactive" }),
    );
    React.useEffect(() => {
        if (endedStatus && urlTab !== "inactive") normaliseTab();
    }, [endedStatus, urlTab]);

    const status: SessionListStatus = endedStatus ?? STATUS_BY_TAB[tab];

    /** All and Active drop the ended status in the same update. */
    const setTab = (next: SessionTab) =>
        setView({
            tab: next,
            ...(next === "inactive" ? {} : { filters: { endedStatus: null } }),
        });

    /** An ended status moves to Inactive; Reset stays where it is. */
    const setFilters = (values: SessionFilters) =>
        setView({
            tab: values.endedStatus ? "inactive" : tab,
            filters: values,
        });

    /** Writes the box's text as typed (blank removes it); resets the page. */
    const setSearch = (text: string) => {
        const next = text.slice(0, SESSION_SEARCH_MAX);
        return table.setExtra({ q: next.trim() ? next : null });
    };

    /** The no results panel's Clear filters: All, no search, no filter. */
    const clearAll = () => table.clearAll();

    return {
        tab,
        status,
        search,
        /** Sent to the API only when not blank. */
        searchText,
        page: table.page,
        filters: table.filters,
        defaultFilters: table.defaultFilters,
        activeFilterCount: table.activeFilterCount,
        hasActiveFilters:
            table.activeFilterCount > 0 || tab !== "all" || searchText !== "",
        setTab,
        setFilters,
        setSearch,
        setPage: table.setPage,
        clampPage: table.clampPage,
        clearAll,
    };
}

export type SessionListParams = ReturnType<typeof useSessionListParams>;
