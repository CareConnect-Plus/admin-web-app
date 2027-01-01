import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import {
    patientsApi,
    type HealthInputs,
    type HealthList,
    type PatientListParams,
    type RecordListParams,
} from "@/features/patients/api/patientsApi";
import {
    registerPatient,
    retryAnswers,
    type Answers,
} from "@/features/patients/api/registerPatient";
import {
    draftChanged,
    planWarnings,
    type PlanWarnings,
} from "@/features/patients/safety";
import type {
    CarePlanDetail,
    CarePlanInput,
    DeviceInput,
    DischargeInput,
    FamilyInput,
    HealthProfile,
    HealthStatusInput,
    IntakeHealth,
    PatientInput,
    ReviewInput,
    WithdrawInput,
} from "@/features/patients/types";

/** Query keys for People & Care, rooted at `["patients"]` (spec 0006 AC-13). */
export const patientsKeys = {
    all: ["patients"] as const,
    summary: () => [...patientsKeys.all, "summary"] as const,
    list: (params: PatientListParams) =>
        [...patientsKeys.all, "list", params] as const,
    /** Everything about one patient sits under this key. */
    patient: (id: string) => [...patientsKeys.all, "patient", id] as const,
    detail: (id: string) => [...patientsKeys.patient(id), "detail"] as const,
    part: (id: string, name: string, ...rest: unknown[]) =>
        [...patientsKeys.patient(id), name, ...rest] as const,
};

async function medicationCheck(
    id: string,
    draft: CarePlanDetail,
    signal: AbortSignal,
): Promise<PlanWarnings> {
    const [profile, versions] = await Promise.all([
        patientsApi.health(id, signal),
        patientsApi.carePlans(id, signal),
    ]);
    const active = versions.find(({ status }) => status === "ACTIVE");
    const replaced =
        active && (await patientsApi.carePlan(id, active.id, signal));
    return planWarnings(
        draft.plan.medications,
        replaced?.plan.medications,
        profile.medications,
    );
}

export const patientsQueries = {
    summary: () =>
        queryOptions({
            queryKey: patientsKeys.summary(),
            queryFn: ({ signal }) => patientsApi.summary(signal),
        }),
    /** Keeps the previous page on screen while the next one loads. */
    list: (params: PatientListParams) =>
        queryOptions({
            queryKey: patientsKeys.list(params),
            queryFn: ({ signal }) => patientsApi.list(params, signal),
            placeholderData: keepPreviousData,
        }),
    detail: (id: string) =>
        queryOptions({
            queryKey: patientsKeys.detail(id),
            queryFn: ({ signal }) => patientsApi.detail(id, signal),
        }),
    assessment: (id: string) =>
        queryOptions({
            queryKey: patientsKeys.part(id, "assessment"),
            queryFn: ({ signal }) => patientsApi.assessment(id, signal),
        }),
    carePlans: (id: string) =>
        queryOptions({
            queryKey: patientsKeys.part(id, "care-plans"),
            queryFn: ({ signal }) => patientsApi.carePlans(id, signal),
        }),
    carePlan: (id: string, planId: string) =>
        queryOptions({
            queryKey: patientsKeys.part(id, "care-plans", planId),
            queryFn: ({ signal }) => patientsApi.carePlan(id, planId, signal),
        }),
    /**
     * What to check before approving `draft`, always read fresh (AC-18). It
     * fails only when the draft does not load. `warnings` is null when the
     * medication lists do not.
     */
    approvalCheck: (id: string, draft: CarePlanDetail) =>
        queryOptions({
            queryKey: patientsKeys.part(id, "approval", draft.version.id),
            queryFn: async ({ signal }) => {
                const [now, warnings] = await Promise.all([
                    patientsApi.carePlan(id, draft.version.id, signal),
                    medicationCheck(id, draft, signal).catch(() => null),
                ]);
                return { changed: draftChanged(draft, now), warnings };
            },
            staleTime: 0,
            gcTime: 0,
            refetchOnWindowFocus: false,
        }),
    health: (id: string) =>
        queryOptions({
            queryKey: patientsKeys.part(id, "health"),
            queryFn: ({ signal }) => patientsApi.health(id, signal),
        }),
    devices: (id: string) =>
        queryOptions({
            queryKey: patientsKeys.part(id, "devices"),
            queryFn: ({ signal }) => patientsApi.devices(id, signal),
        }),
    visits: (id: string, params: RecordListParams) =>
        queryOptions({
            queryKey: patientsKeys.part(id, "visits", params),
            queryFn: ({ signal }) => patientsApi.visits(id, params, signal),
            placeholderData: keepPreviousData,
        }),
    emar: (id: string, params: RecordListParams) =>
        queryOptions({
            queryKey: patientsKeys.part(id, "emar", params),
            queryFn: ({ signal }) => patientsApi.emar(id, params, signal),
            placeholderData: keepPreviousData,
        }),
    family: (id: string) =>
        queryOptions({
            queryKey: patientsKeys.part(id, "family"),
            queryFn: ({ signal }) => patientsApi.family(id, signal),
        }),
    consents: (id: string) =>
        queryOptions({
            queryKey: patientsKeys.part(id, "consents"),
            queryFn: ({ signal }) => patientsApi.consents(id, signal),
        }),
};

/** Most changes reach other tabs and the list, so every one refetches them all. */
const refresh = (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: patientsKeys.all });

/** A health profile change answers with the whole profile, so show it at once. */
const healthMutation = <Variables>(
    queryClient: QueryClient,
    id: string,
    mutationFn: (variables: Variables) => Promise<HealthProfile>,
) =>
    mutationOptions({
        mutationFn,
        onSuccess: profile => {
            queryClient.setQueryData(
                patientsQueries.health(id).queryKey,
                profile,
            );
        },
        // Also after a failure: one change can be several calls, and the ones
        // before the failure did save.
        onSettled: () => refresh(queryClient),
    });

/**
 * One mutation for each action. A failed one toasts the server's message
 * (spec 0006 AC-11), except where the screen says more: those set
 * `toast: false`.
 */
export const patientsMutations = {
    /** The form puts the errors it knows beside their fields. */
    create: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (values: {
                input: PatientInput;
                health: IntakeHealth;
            }) => registerPatient(values.input, values.health),
            meta: { toast: false },
            onSuccess: () => refresh(queryClient),
        }),
    /** The health answers that did not save with the patient (AC-23). */
    retryAnswers: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (answers: Answers) => retryAnswers(id, answers),
            meta: { toast: false },
            onSettled: () => refresh(queryClient),
        }),
    update: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: PatientInput) => patientsApi.update(id, input),
            meta: { toast: false },
            onSuccess: () => refresh(queryClient),
        }),
    /** The discharge flow has its own dialog for a visit in progress. */
    discharge: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: DischargeInput) =>
                patientsApi.discharge(id, input),
            meta: { toast: false },
            onSuccess: () => refresh(queryClient),
        }),
    exportRecord: (id: string) =>
        mutationOptions({ mutationFn: () => patientsApi.exportRecord(id) }),
    remindAssessment: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: () => patientsApi.remindAssessment(id),
            onSuccess: () => refresh(queryClient),
        }),

    /** Changes the draft `planId`, or starts a new version when it is null. */
    saveCarePlan: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: ({
                planId,
                input,
            }: {
                planId: string | null;
                input: CarePlanInput;
            }) =>
                planId
                    ? patientsApi.updateCarePlan(id, planId, input)
                    : patientsApi.createCarePlan(id, input),
            onSuccess: () => refresh(queryClient),
        }),
    approveCarePlan: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (planId: string) =>
                patientsApi.approveCarePlan(id, planId),
            onSuccess: () => refresh(queryClient),
        }),

    /** Adds a record, or changes the one with `recordId`. */
    saveHealthRecord: (queryClient: QueryClient, id: string) =>
        healthMutation(
            queryClient,
            id,
            ({
                list,
                recordId,
                input,
            }: {
                [List in HealthList]: {
                    list: List;
                    recordId: string | null;
                    input: HealthInputs[List];
                };
            }[HealthList]) =>
                recordId
                    ? patientsApi.updateHealthRecord(id, list, recordId, input)
                    : patientsApi.addHealthRecord(id, list, input),
        ),
    removeHealthRecord: (queryClient: QueryClient, id: string) =>
        healthMutation(
            queryClient,
            id,
            ({
                list,
                recordId,
                reason,
            }: {
                list: HealthList;
                recordId: string;
                reason: string;
            }) => patientsApi.removeHealthRecord(id, list, recordId, reason),
        ),
    /** The conditions dialog ticks several at once; the API takes one. */
    changeConditions: (queryClient: QueryClient, id: string) =>
        healthMutation(
            queryClient,
            id,
            async ({
                add,
                removeIds,
                reason,
            }: {
                add: string[];
                removeIds: string[];
                /** Why the removed ones go. Empty when none do. */
                reason: string;
            }) => {
                let profile: HealthProfile | undefined;
                for (const recordId of removeIds)
                    profile = await patientsApi.removeHealthRecord(
                        id,
                        "conditions",
                        recordId,
                        reason,
                    );
                for (const name of add)
                    profile = await patientsApi.addHealthRecord(
                        id,
                        "conditions",
                        { name },
                    );
                return profile ?? patientsApi.health(id);
            },
        ),
    saveHealthStatus: (queryClient: QueryClient, id: string) =>
        healthMutation(queryClient, id, (input: HealthStatusInput) =>
            patientsApi.updateHealthStatus(id, input),
        ),
    reviewUpdate: (queryClient: QueryClient, id: string) =>
        healthMutation(
            queryClient,
            id,
            ({ updateId, input }: { updateId: string; input: ReviewInput }) =>
                patientsApi.reviewUpdate(id, updateId, input),
        ),

    linkDevice: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: DeviceInput) =>
                patientsApi.linkDevice(id, input),
            onSuccess: () => refresh(queryClient),
        }),
    unlinkDevice: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (deviceId: string) =>
                patientsApi.unlinkDevice(id, deviceId),
            onSuccess: () => refresh(queryClient),
        }),
    inviteFamily: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: FamilyInput) =>
                patientsApi.inviteFamily(id, input),
            onSuccess: () => refresh(queryClient),
        }),
    revokeFamily: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (memberId: string) =>
                patientsApi.revokeFamily(id, memberId),
            onSuccess: () => refresh(queryClient),
        }),
    withdrawConsent: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: ({
                code,
                input,
            }: {
                code: string;
                input: WithdrawInput;
            }) => patientsApi.withdrawConsent(id, code, input),
            onSuccess: () => refresh(queryClient),
        }),
};
