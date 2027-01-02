import type {
    Biometrics,
    ClinicalThresholds,
    Device,
    DeviceDetail,
    DoseDetail,
    DoseRow,
    DoseStatus,
    EmarSummary,
    EwsDetail,
    EwsRow,
    EwsStatus,
    EwsSummary,
    IncidentDetail,
    IncidentRow,
    IncidentSeverity,
    IncidentStatus,
    IncidentSummary,
    InteractionInput,
    Review,
    ReviewCycle,
    ReviewDetail,
    ReviewInput,
    ReviewStatus,
    ReviewSummary,
    ThresholdInput,
} from "@/features/clinical/types";
import type { DeviceInput } from "@/features/patients/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The Clinical Management calls (spec 0011). The path is fixed to the tenant
 * prefix, not `adminPath`: the platform portal has no clinical records.
 */
const path = (...parts: string[]) =>
    ["/api/v1/admin/tenant/clinical", ...parts.map(encodeURIComponent)].join(
        "/",
    );

type ListParams<Status extends string> = {
    status?: Status;
    search?: string;
    /** 0 based, as the API counts. */
    page: number;
    size: number;
};
/** Calendar days, both included. */
type DayRange = { from?: string; to?: string };

export type IncidentListParams = ListParams<IncidentStatus> &
    DayRange & { severity?: IncidentSeverity };
export type DoseListParams = ListParams<DoseStatus> & DayRange;
export type EwsListParams = ListParams<EwsStatus>;
/** `UPCOMING` includes the reviews that are due soon. */
export type ReviewListParams = ListParams<ReviewStatus> & {
    cycle?: ReviewCycle;
};

async function get<T>(url: string, signal?: AbortSignal, params?: object) {
    const { data } = await apiClient.get<T>(url, { params, signal });
    return data;
}
async function post<T>(url: string, body: object) {
    const { data } = await apiClient.post<T>(url, body);
    return data;
}
async function put<T>(url: string, body: object) {
    const { data } = await apiClient.put<T>(url, body);
    return data;
}

export const clinicalApi = {
    incidents: (params: IncidentListParams, signal?: AbortSignal) =>
        get<Page<IncidentRow>>(path("incidents"), signal, params),
    incidentSummary: (signal?: AbortSignal) =>
        get<IncidentSummary>(path("incidents", "summary"), signal),
    incident: (id: string, signal?: AbortSignal) =>
        get<IncidentDetail>(path("incidents", id), signal),
    startReview: (id: string) =>
        post<IncidentDetail>(path("incidents", id, "review"), {}),
    /** The note goes to the carer. 409 `ALREADY_RESOLVED`. */
    signOff: (id: string, note: string) =>
        post<IncidentDetail>(path("incidents", id, "sign-off"), { note }),

    doses: (params: DoseListParams, signal?: AbortSignal) =>
        get<Page<DoseRow>>(path("emar"), signal, params),
    emarSummary: (signal?: AbortSignal) =>
        get<EmarSummary>(path("emar", "summary"), signal),
    dose: (id: string, signal?: AbortSignal) =>
        get<DoseDetail>(path("emar", id), signal),
    /** APPROVED lets the carer give the dose. The note goes to the carer. */
    decideInteraction: (id: string, input: InteractionInput) =>
        post<DoseDetail>(path("emar", id, "interaction"), input),
    followUp: (id: string, note: string) =>
        post<DoseDetail>(path("emar", id, "follow-up"), { note }),

    scores: (params: EwsListParams, signal?: AbortSignal) =>
        get<Page<EwsRow>>(path("ews"), signal, params),
    ewsSummary: (signal?: AbortSignal) =>
        get<EwsSummary>(path("ews", "summary"), signal),
    score: (patientId: string, signal?: AbortSignal) =>
        get<EwsDetail>(path("ews", patientId), signal),
    thresholds: (signal?: AbortSignal) =>
        get<ClinicalThresholds>(path("ews", "thresholds"), signal),
    /** Counts as the clinical sign off, for every patient. */
    saveThresholds: (input: ThresholdInput) =>
        put<ClinicalThresholds>(path("ews", "thresholds"), input),

    reviews: (params: ReviewListParams, signal?: AbortSignal) =>
        get<Page<Review>>(path("reviews"), signal, params),
    reviewSummary: (signal?: AbortSignal) =>
        get<ReviewSummary>(path("reviews", "summary"), signal),
    review: (id: string, signal?: AbortSignal) =>
        get<ReviewDetail>(path("reviews", id), signal),
    /** 409 `ALREADY_SCHEDULED` for a second open review with the same cycle. */
    scheduleReview: (input: ReviewInput) =>
        post<ReviewDetail>(path("reviews"), input),
    /** The patient and cycle must go back unchanged. */
    updateReview: (id: string, input: ReviewInput) =>
        put<ReviewDetail>(path("reviews", id), input),
    /** Also schedules the next review, one cycle from today. */
    completeReview: (id: string, note: string) =>
        post<ReviewDetail>(path("reviews", id, "complete"), { note }),

    biometrics: (patientId: string, signal?: AbortSignal) =>
        get<Biometrics>(path("biometrics", patientId), signal),
    /** 409 `CONSENT_REQUIRED` or `DEVICE_IN_USE`. */
    linkDevice: (patientId: string, input: DeviceInput) =>
        post<Device>(path("biometrics", patientId, "devices"), input),
    device: (id: string, signal?: AbortSignal) =>
        get<DeviceDetail>(path("devices", id), signal),
    async setInactivity(id: string, inactivityHours: number) {
        const { data } = await apiClient.patch<DeviceDetail>(
            path("devices", id),
            { inactivityHours },
        );
        return data;
    },
    async unlinkDevice(id: string) {
        const { data } = await apiClient.delete<Device>(path("devices", id));
        return data;
    },
};
