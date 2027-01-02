import type { DateWindow } from "@/features/reports/lib/period";
import {
    readRows,
    readSummary,
    type CareRow,
} from "@/features/reports/lib/careFields";
import type {
    CarerRating,
    CareReport,
    RatedVisit,
    Satisfaction,
} from "@/features/reports/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/* The tenant report calls (spec 0014). Reports only read: nothing is saved. */
const path = (...parts: string[]) =>
    ["/api/v1/admin/tenant/reports", ...parts.map(encodeURIComponent)].join(
        "/",
    );

/** Building a file can be slow, so it waits longer than the usual 30 seconds. */
const FILE_TIMEOUT_MS = 120_000;

/** 0 based, as the API counts. */
type Paging = { page: number; size: number };
export type CarerRatingParams = DateWindow & { lowOnly?: true } & Paging;
export type RatedVisitParams = CarerRatingParams & { carerId: string };
export type CareRowParams = DateWindow & Paging;

/** One page of a report's rows, and the fields the server did not send. */
export type CareRows<R extends CareReport> = Page<CareRow<R>> & {
    absent: string[];
};

async function get<T>(url: string, signal?: AbortSignal, params?: object) {
    const { data } = await apiClient.get<T>(url, { params, signal });
    return data;
}

export const reportsApi = {
    satisfaction: (window: DateWindow, signal?: AbortSignal) =>
        get<Satisfaction>(path("satisfaction"), signal, window),
    carerRatings: (params: CarerRatingParams, signal?: AbortSignal) =>
        get<Page<CarerRating>>(path("satisfaction", "carers"), signal, params),
    ratedVisits: (params: RatedVisitParams, signal?: AbortSignal) =>
        get<Page<RatedVisit>>(path("satisfaction", "visits"), signal, params),

    async careSummary<R extends CareReport>(
        report: R,
        window: DateWindow,
        signal?: AbortSignal,
    ) {
        return readSummary(
            report,
            await get<unknown>(path("care", report, "summary"), signal, window),
        );
    },
    async careRows<R extends CareReport>(
        report: R,
        params: CareRowParams,
        signal?: AbortSignal,
    ): Promise<CareRows<R>> {
        const page = await get<Page<unknown>>(
            path("care", report),
            signal,
            params,
        );
        const { value, absent } = readRows(report, page.items);
        return { ...page, items: value, absent };
    },
    /** The server's CSV, with every row of the period. */
    async exportCare(report: CareReport, window: DateWindow) {
        const { data } = await apiClient.get<Blob>(
            path("care", report, "export"),
            {
                params: window,
                responseType: "blob",
                timeout: FILE_TIMEOUT_MS,
                headers: { Accept: "text/csv, */*" },
            },
        );
        return data;
    },
};
