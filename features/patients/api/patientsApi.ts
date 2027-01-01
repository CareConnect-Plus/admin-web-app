import type {
    Allergy,
    AllergyInput,
    AssessmentView,
    CarePlanDetail,
    CarePlanInput,
    CarePlanVersion,
    Condition,
    ConditionInput,
    Consents,
    DeviceInput,
    DischargeInput,
    FamilyInput,
    FamilyMember,
    HealthProfile,
    HealthStatusInput,
    Medication,
    MedicationInput,
    PatientCreated,
    PatientDetail,
    PatientDevice,
    PatientDose,
    PatientInput,
    PatientRow,
    PatientStatus,
    PatientSummary,
    PatientVisit,
    ReviewInput,
    WithdrawInput,
} from "@/features/patients/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The People & Care calls (spec 0031). The path is fixed to the tenant prefix,
 * not `adminPath`: the platform portal has no patients.
 */
const PATIENTS = "/api/v1/admin/tenant/patients";
const path = (patientId: string, ...rest: string[]) =>
    [PATIENTS, ...[patientId, ...rest].map(encodeURIComponent)].join("/");

export type PatientListParams = {
    status?: PatientStatus;
    /** Matches name, patient code, email or phone. */
    search?: string;
    /** 0 based, as the API counts. */
    page: number;
    size: number;
};
export type RecordListParams = { status?: string; page: number; size: number };

/** The lists on the health profile, as the API names them. */
export type HealthInputs = {
    conditions: ConditionInput;
    medications: MedicationInput;
    allergies: AllergyInput;
};
export type HealthList = keyof HealthInputs;
export type HealthRecords = {
    conditions: Condition;
    medications: Medication;
    allergies: Allergy;
};

async function get<T>(url: string, signal?: AbortSignal, params?: object) {
    const { data } = await apiClient.get<T>(url, { params, signal });
    return data;
}
async function post<T>(url: string, body?: object) {
    const { data } = await apiClient.post<T>(url, body);
    return data;
}
async function put<T>(url: string, body: object) {
    const { data } = await apiClient.put<T>(url, body);
    return data;
}
async function remove<T>(url: string) {
    const { data } = await apiClient.delete<T>(url);
    return data;
}

export const patientsApi = {
    list: (params: PatientListParams, signal?: AbortSignal) =>
        get<Page<PatientRow>>(PATIENTS, signal, params),
    summary: (signal?: AbortSignal) =>
        get<PatientSummary>(`${PATIENTS}/summary`, signal),
    detail: (id: string, signal?: AbortSignal) =>
        get<PatientDetail>(path(id), signal),
    create: (input: PatientInput) => post<PatientCreated>(PATIENTS, input),
    /** Sends the whole form. Leaving `nin` out keeps it. */
    update: (id: string, input: PatientInput) =>
        put<PatientDetail>(path(id), input),
    /** 409 `ACTIVE_VISIT` while a visit is in progress. */
    discharge: (id: string, input: DischargeInput) =>
        post<PatientDetail>(path(id, "discharge"), input),

    /** The patient's whole record as a CSV file. */
    async exportRecord(id: string): Promise<Blob> {
        const { data } = await apiClient.get<Blob>(path(id, "export"), {
            responseType: "blob",
            headers: { Accept: "text/csv, */*" },
        });
        return data;
    },

    assessment: (id: string, signal?: AbortSignal) =>
        get<AssessmentView>(path(id, "assessment"), signal),
    remindAssessment: (id: string) =>
        post<AssessmentView>(path(id, "assessment", "reminder")),

    /** Newest first. */
    carePlans: (id: string, signal?: AbortSignal) =>
        get<CarePlanVersion[]>(path(id, "care-plans"), signal),
    carePlan: (id: string, planId: string, signal?: AbortSignal) =>
        get<CarePlanDetail>(path(id, "care-plans", planId), signal),
    /** The first draft, or the next version of an approved plan. */
    createCarePlan: (id: string, input: CarePlanInput) =>
        post<CarePlanDetail>(path(id, "care-plans"), input),
    updateCarePlan: (id: string, planId: string, input: CarePlanInput) =>
        put<CarePlanDetail>(path(id, "care-plans", planId), input),
    approveCarePlan: (id: string, planId: string) =>
        post<CarePlanDetail>(path(id, "care-plans", planId, "approve")),

    health: (id: string, signal?: AbortSignal) =>
        get<HealthProfile>(path(id, "health-profile"), signal),
    addHealthRecord: <List extends HealthList>(
        id: string,
        list: List,
        input: HealthInputs[List],
    ) => post<HealthProfile>(path(id, "health-profile", list), input),
    /** `reason` is required. */
    updateHealthRecord: <List extends HealthList>(
        id: string,
        list: List,
        recordId: string,
        input: HealthInputs[List],
    ) => put<HealthProfile>(path(id, "health-profile", list, recordId), input),
    /** The API takes a removal without a reason; this portal always asks. */
    removeHealthRecord: (
        id: string,
        list: HealthList,
        recordId: string,
        reason: string,
    ) =>
        post<HealthProfile>(
            path(id, "health-profile", list, recordId, "remove"),
            { reason },
        ),
    /** Mobility and cognition are always saved together. */
    updateHealthStatus: (id: string, input: HealthStatusInput) =>
        put<HealthProfile>(path(id, "health-profile", "status"), input),
    reviewUpdate: (id: string, updateId: string, input: ReviewInput) =>
        post<HealthProfile>(path(id, "updates", updateId, "review"), input),

    devices: (id: string, signal?: AbortSignal) =>
        get<PatientDevice[]>(path(id, "devices"), signal),
    linkDevice: (id: string, input: DeviceInput) =>
        post<PatientDevice>(path(id, "devices"), input),
    unlinkDevice: (id: string, deviceId: string) =>
        remove<PatientDevice>(path(id, "devices", deviceId)),

    visits: (id: string, params: RecordListParams, signal?: AbortSignal) =>
        get<Page<PatientVisit>>(path(id, "visits"), signal, params),
    emar: (id: string, params: RecordListParams, signal?: AbortSignal) =>
        get<Page<PatientDose>>(path(id, "emar"), signal, params),

    /** Everyone but people whose access was revoked. */
    family: (id: string, signal?: AbortSignal) =>
        get<FamilyMember[]>(path(id, "family"), signal),
    inviteFamily: (id: string, input: FamilyInput) =>
        post<FamilyMember[]>(path(id, "family"), input),
    revokeFamily: (id: string, memberId: string) =>
        remove<FamilyMember[]>(path(id, "family", memberId)),

    consents: (id: string, signal?: AbortSignal) =>
        get<Consents>(path(id, "consents"), signal),
    withdrawConsent: (id: string, code: string, input: WithdrawInput) =>
        post<Consents>(path(id, "consents", code, "withdraw"), input),
};
