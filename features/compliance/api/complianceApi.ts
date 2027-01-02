import type {
    ConsentEvent,
    ConsentMethod,
    ConsentRecord,
    ConsentRow,
    ConsentSummary,
    ReportInput,
    ReportRun,
} from "@/features/compliance/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The compliance calls (spec 0013). The path is fixed to the tenant prefix, not
 * `adminPath`: the platform portal has no consent records.
 */
const path = (...parts: string[]) =>
    ["/api/v1/admin/tenant/compliance", ...parts.map(encodeURIComponent)].join(
        "/",
    );

/** Building a file can be slow, so these wait longer than the usual 30 seconds. */
const FILE_TIMEOUT_MS = 120_000;

/** 0 based, as the API counts. */
type Paging = { page: number; size: number };
export type ConsentFilters = {
    event?: ConsentEvent;
    code?: string;
    method?: ConsentMethod;
    search?: string;
    /** Calendar days, both included. */
    from?: string;
    to?: string;
};
export type ConsentListParams = ConsentFilters & Paging;
export type ReportListParams = Paging;

async function get<T>(url: string, signal?: AbortSignal, params?: object) {
    const { data } = await apiClient.get<T>(url, { params, signal });
    return data;
}
async function getFile(url: string, accept: string, params?: object) {
    const { data } = await apiClient.get<Blob>(url, {
        params,
        responseType: "blob",
        timeout: FILE_TIMEOUT_MS,
        headers: { Accept: `${accept}, */*` },
    });
    return data;
}

export const complianceApi = {
    consents: (params: ConsentListParams, signal?: AbortSignal) =>
        get<Page<ConsentRow>>(path("consents"), signal, params),
    consentSummary: (signal?: AbortSignal) =>
        get<ConsentSummary>(path("consents", "summary"), signal),
    consent: (id: string, signal?: AbortSignal) =>
        get<ConsentRecord>(path("consents", id), signal),
    /** Every matching event, from every page. */
    exportConsents: (filters: ConsentFilters) =>
        getFile(path("consents", "export"), "text/csv", filters),

    reports: (params: ReportListParams, signal?: AbortSignal) =>
        get<Page<ReportRun>>(path("reports"), signal, params),
    async generateReport(input: ReportInput) {
        const { data } = await apiClient.post<ReportRun>(
            path("reports"),
            input,
            { timeout: FILE_TIMEOUT_MS },
        );
        return data;
    },
    /** Built from the current records, so it can differ from an earlier one. */
    downloadReport: (id: string) =>
        getFile(path("reports", id, "download"), "application/pdf, text/csv"),
};
