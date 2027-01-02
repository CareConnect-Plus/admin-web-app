"use client";

import { tableFilter, useTableParams } from "@/components/patterns/data-table";

export const ADMIN_TABS = [
    { value: "all", label: "All", status: null },
    { value: "active", label: "Active", status: "ACTIVE" },
    { value: "pending", label: "Pending Invitation", status: "INVITED" },
    { value: "suspended", label: "Suspended", status: "SUSPENDED" },
    { value: "deactivated", label: "Deactivated", status: "DEACTIVATED" },
] as const;

const FILTERS = {
    from: tableFilter.isoDate(),
    to: tableFilter.isoDate(),
    roles: tableFilter.ids(),
};

/** The admin table's page, status tab and filters, kept in the URL. */
export function useAdminsParams() {
    const params = useTableParams({
        tabs: ADMIN_TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });
    return {
        ...params,
        /** The status the tab stands for. Null on "All". */
        status:
            ADMIN_TABS.find(tab => tab.value === params.tab)?.status ?? null,
    };
}

export type AdminsParams = ReturnType<typeof useAdminsParams>;
