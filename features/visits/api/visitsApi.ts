import type {
    LiveMap,
    VisitDetail,
    VisitRow,
    VisitStatus,
    VisitSummary,
} from "@/features/visits/types";
import { apiClient } from "@/lib/api/client";
import type { IsoDate, Page } from "@/lib/api/types";

/*
 * The Visits & Operations calls (spec 0017), all read only. The path is fixed
 * to the tenant prefix, not `adminPath`: the platform portal has no visits.
 */
const VISITS = "/api/v1/admin/tenant/visits";

export type VisitListParams = {
    /** Leave out for every status. */
    status?: VisitStatus;
    /** Matches patient name, patient code, visit ID or carer name. */
    search?: string;
    /** One person's visits only. */
    carerId?: string;
    /** Inclusive days. */
    from?: IsoDate;
    to?: IsoDate;
    /** 0 based, as the API counts. */
    page: number;
    size: number;
};

async function get<T>(url: string, signal?: AbortSignal, params?: object) {
    const { data } = await apiClient.get<T>(url, { params, signal });
    return data;
}

export const visitsApi = {
    /** Newest first, except Upcoming, which is soonest first. */
    list: (params: VisitListParams, signal?: AbortSignal) =>
        get<Page<VisitRow>>(VISITS, signal, params),
    /** Counts every visit recorded, whatever the list's filters. */
    summary: (signal?: AbortSignal) =>
        get<VisitSummary>(`${VISITS}/summary`, signal),
    /** 404 `VISIT_NOT_FOUND` for an unknown id. */
    detail: (visitId: string, signal?: AbortSignal) =>
        get<VisitDetail>(`${VISITS}/${encodeURIComponent(visitId)}`, signal),
    /**
     * Every area at once. Never send `area`: a concern in an area the admin is
     * not looking at would go unseen (AC-14).
     */
    liveMap: (signal?: AbortSignal) =>
        get<LiveMap>(`${VISITS}/live-map`, signal),
};
