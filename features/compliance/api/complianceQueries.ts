import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
} from "@tanstack/react-query";

import {
    complianceApi,
    type ConsentFilters,
    type ConsentListParams,
    type ReportListParams,
} from "@/features/compliance/api/complianceApi";
import type { ReportInput, ReportRun } from "@/features/compliance/types";

/** Query keys for Compliance, rooted at `["compliance"]`. */
export const complianceKeys = {
    all: ["compliance"] as const,
    consents: () => [...complianceKeys.all, "consents"] as const,
    /** Every page of the report log, asked for again after one is generated. */
    reports: () => [...complianceKeys.all, "reports"] as const,
};

/** Never fresh: opening a page always asks again. There is no timer. */
const LIVE = { staleTime: 0 } as const;

export const complianceQueries = {
    /** Both lists keep the previous page on screen while the next one loads. */
    consents: (params: ConsentListParams) =>
        queryOptions({
            queryKey: [...complianceKeys.consents(), "list", params] as const,
            queryFn: ({ signal }) => complianceApi.consents(params, signal),
            placeholderData: keepPreviousData,
            ...LIVE,
        }),
    consentSummary: () =>
        queryOptions({
            queryKey: [...complianceKeys.consents(), "summary"] as const,
            queryFn: ({ signal }) => complianceApi.consentSummary(signal),
            ...LIVE,
        }),
    consent: (id: string) =>
        queryOptions({
            queryKey: [...complianceKeys.consents(), "record", id] as const,
            queryFn: ({ signal }) => complianceApi.consent(id, signal),
            ...LIVE,
        }),
    reports: (params: ReportListParams) =>
        queryOptions({
            queryKey: [...complianceKeys.reports(), params] as const,
            queryFn: ({ signal }) => complianceApi.reports(params, signal),
            placeholderData: keepPreviousData,
            ...LIVE,
        }),
};

/** Sent at once or fails: nothing waits for the connection to come back. */
const AT_ONCE = { networkMode: "always" } as const;

export const complianceMutations = {
    exportConsents: () =>
        mutationOptions({
            mutationFn: (filters: ConsentFilters) =>
                complianceApi.exportConsents(filters),
            ...AT_ONCE,
        }),
    /** The form says what went wrong, through `sendOnce`. */
    generateReport: () =>
        mutationOptions({
            mutationFn: (input: ReportInput) =>
                complianceApi.generateReport(input),
            meta: { toast: false },
            ...AT_ONCE,
        }),
    downloadReport: () =>
        mutationOptions({
            mutationFn: ({ id }: ReportRun) => complianceApi.downloadReport(id),
            ...AT_ONCE,
        }),
};
