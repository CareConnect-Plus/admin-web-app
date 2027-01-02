import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { auditApi, type AuditListParams } from "@/features/audit/api/auditApi";
import type { AuditView } from "@/features/audit/lib/filters";
import { isAccessDenied } from "@/lib/api/errors";

/** Query keys for the platform audit log, rooted at `["audit"]`. */
export const auditKeys = {
    all: ["audit"] as const,
    list: (params: AuditListParams) =>
        [...auditKeys.all, "list", params] as const,
    record: (id: string) => [...auditKeys.all, "record", id] as const,
    filters: () => [...auditKeys.all, "filters"] as const,
};

/**
 * Read again on opening the page and on coming back to the tab, never on a
 * timer. Being offline is a failure to show, not a silent wait.
 */
const LIVE = { staleTime: 0, networkMode: "always" } as const;

/** Rows hold personal data, so none are kept once they leave the screen. */
const NOT_KEPT = { gcTime: 0 } as const;

export const auditQueries = {
    /** Keeps the previous page on screen while the next one loads. */
    list: (params: AuditListParams) =>
        queryOptions({
            queryKey: auditKeys.list(params),
            queryFn: ({ signal }) => auditApi.list(params, signal),
            placeholderData: keepPreviousData,
            ...LIVE,
            ...NOT_KEPT,
        }),
    record: (id: string) =>
        queryOptions({
            queryKey: auditKeys.record(id),
            queryFn: ({ signal }) => auditApi.record(id, signal),
            ...LIVE,
            ...NOT_KEPT,
        }),
    filters: () =>
        queryOptions({
            queryKey: auditKeys.filters(),
            queryFn: ({ signal }) => auditApi.filters(signal),
            ...LIVE,
        }),
};

export const auditMutations = {
    /** A failure shows the usual toast. */
    exportLog: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (view: AuditView) => auditApi.exportLog(view),
            networkMode: "always",
            onError: error => {
                // Reading again shows whether the page is refused too.
                if (isAccessDenied(error))
                    void queryClient.invalidateQueries({
                        queryKey: auditKeys.all,
                    });
            },
        }),
};
