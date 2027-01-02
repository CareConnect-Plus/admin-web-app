import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type Query,
    type QueryClient,
} from "@tanstack/react-query";

import {
    clinicalApi,
    type DoseListParams,
    type EwsListParams,
    type IncidentListParams,
    type ReviewListParams,
} from "@/features/clinical/api/clinicalApi";
import { EMAR_REFRESH_SECONDS } from "@/features/clinical/rules";
import type {
    InteractionInput,
    ReviewInput,
    ThresholdInput,
} from "@/features/clinical/types";
import { patientsKeys } from "@/features/patients/api/patientsQueries";
import type { DeviceInput } from "@/features/patients/types";
import { isAccessDenied, type ApiClientError } from "@/lib/api/errors";

type Section = "incidents" | "emar" | "ews" | "reviews" | "devices";

/** Query keys for Clinical Management, rooted at `["clinical"]`. */
export const clinicalKeys = {
    all: ["clinical"] as const,
    /** A section's list and figures, asked for again after every save. */
    overview: (section: Section) =>
        [...clinicalKeys.all, section, "overview"] as const,
    summary: (section: Section) =>
        [...clinicalKeys.overview(section), "summary"] as const,
    list: (section: Section, params: object | string) =>
        [...clinicalKeys.overview(section), "list", params] as const,
    record: (section: Section, id: string) =>
        [...clinicalKeys.all, section, "record", id] as const,
};

/*
 * Never fresh: carers, the app and other clinicians change these records all
 * day, so opening a page always asks again.
 */
const LIVE = { staleTime: 0 } as const;

/**
 * The open eMAR page asks again every minute, so a blocked dose shows soon.
 * React Query pauses this while the browser tab is hidden.
 */
const EVERY_MINUTE = {
    ...LIVE,
    // The next refresh is the retry, and being offline is a failure to show.
    retry: false,
    networkMode: "always",
    refetchOnWindowFocus: ({ state }: AnyQuery) => !isAccessDenied(state.error),
    refetchInterval: ({ state }: AnyQuery) =>
        !isAccessDenied(state.error) && EMAR_REFRESH_SECONDS * 1000,
} as const;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- shared by two queries with different data
type AnyQuery = Query<any, ApiClientError, any, any>;

export const clinicalQueries = {
    incidentSummary: () =>
        queryOptions({
            queryKey: clinicalKeys.summary("incidents"),
            queryFn: ({ signal }) => clinicalApi.incidentSummary(signal),
            ...LIVE,
        }),
    /** Every list keeps the previous page on screen while the next one loads. */
    incidents: (params: IncidentListParams) =>
        queryOptions({
            queryKey: clinicalKeys.list("incidents", params),
            queryFn: ({ signal }) => clinicalApi.incidents(params, signal),
            placeholderData: keepPreviousData,
            ...LIVE,
        }),
    incident: (id: string) =>
        queryOptions({
            queryKey: clinicalKeys.record("incidents", id),
            queryFn: ({ signal }) => clinicalApi.incident(id, signal),
            ...LIVE,
        }),

    emarSummary: () =>
        queryOptions({
            queryKey: clinicalKeys.summary("emar"),
            queryFn: ({ signal }) => clinicalApi.emarSummary(signal),
            ...EVERY_MINUTE,
        }),
    doses: (params: DoseListParams) =>
        queryOptions({
            queryKey: clinicalKeys.list("emar", params),
            queryFn: ({ signal }) => clinicalApi.doses(params, signal),
            placeholderData: keepPreviousData,
            ...EVERY_MINUTE,
        }),
    dose: (id: string) =>
        queryOptions({
            queryKey: clinicalKeys.record("emar", id),
            queryFn: ({ signal }) => clinicalApi.dose(id, signal),
            ...LIVE,
        }),

    ewsSummary: () =>
        queryOptions({
            queryKey: clinicalKeys.summary("ews"),
            queryFn: ({ signal }) => clinicalApi.ewsSummary(signal),
            ...LIVE,
        }),
    scores: (params: EwsListParams) =>
        queryOptions({
            queryKey: clinicalKeys.list("ews", params),
            queryFn: ({ signal }) => clinicalApi.scores(params, signal),
            placeholderData: keepPreviousData,
            ...LIVE,
        }),
    score: (patientId: string) =>
        queryOptions({
            queryKey: clinicalKeys.record("ews", patientId),
            queryFn: ({ signal }) => clinicalApi.score(patientId, signal),
            ...LIVE,
        }),
    thresholds: () =>
        queryOptions({
            queryKey: [...clinicalKeys.all, "ews", "thresholds"] as const,
            queryFn: ({ signal }) => clinicalApi.thresholds(signal),
            ...LIVE,
        }),

    reviewSummary: () =>
        queryOptions({
            queryKey: clinicalKeys.summary("reviews"),
            queryFn: ({ signal }) => clinicalApi.reviewSummary(signal),
            ...LIVE,
        }),
    reviews: (params: ReviewListParams) =>
        queryOptions({
            queryKey: clinicalKeys.list("reviews", params),
            queryFn: ({ signal }) => clinicalApi.reviews(params, signal),
            placeholderData: keepPreviousData,
            ...LIVE,
        }),
    review: (id: string) =>
        queryOptions({
            queryKey: clinicalKeys.record("reviews", id),
            queryFn: ({ signal }) => clinicalApi.review(id, signal),
            ...LIVE,
        }),

    biometrics: (patientId: string) =>
        queryOptions({
            queryKey: clinicalKeys.list("devices", patientId),
            queryFn: ({ signal }) => clinicalApi.biometrics(patientId, signal),
            ...LIVE,
        }),
    device: (id: string) =>
        queryOptions({
            queryKey: clinicalKeys.record("devices", id),
            queryFn: ({ signal }) => clinicalApi.device(id, signal),
            ...LIVE,
        }),
};

/**
 * Shows `record` at once, whether we saved it or just read it, and asks for the
 * section's list and figures again. A read already on its way is dropped: its
 * answer may be older.
 */
export async function showRecord<Data>(
    queryClient: QueryClient,
    section: Section,
    id: string,
    record: Data,
) {
    const queryKey = clinicalKeys.record(section, id);
    await queryClient.cancelQueries({ queryKey });
    queryClient.setQueryData(queryKey, record);
    void queryClient.invalidateQueries({
        queryKey: clinicalKeys.overview(section),
    });
}

/** After a save whose answer never came, only reading again tells. */
export const askAgain = (queryClient: QueryClient, section: Section) =>
    void queryClient.invalidateQueries({
        queryKey: [...clinicalKeys.all, section],
    });

/*
 * The screens say what went wrong themselves, so no mutation toasts. Each one
 * is sent at once or fails: a save that waits for the connection to come back
 * could overrule a colleague long after the click.
 */
const SEND_ONCE = { meta: { toast: false }, networkMode: "always" } as const;

/** One mutation for each save, for the record with this id. */
export const clinicalMutations = {
    startReview: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: () => clinicalApi.startReview(id),
            ...SEND_ONCE,
            onSuccess: saved => showRecord(queryClient, "incidents", id, saved),
        }),
    signOff: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (note: string) => clinicalApi.signOff(id, note),
            ...SEND_ONCE,
            onSuccess: saved => showRecord(queryClient, "incidents", id, saved),
        }),

    decideInteraction: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: InteractionInput) =>
                clinicalApi.decideInteraction(id, input),
            ...SEND_ONCE,
            onSuccess: saved => showRecord(queryClient, "emar", id, saved),
        }),
    followUp: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (note: string) => clinicalApi.followUp(id, note),
            ...SEND_ONCE,
            onSuccess: saved => showRecord(queryClient, "emar", id, saved),
        }),

    /** The thresholds decide every patient's status, so all of EWS reloads. */
    saveThresholds: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (input: ThresholdInput) =>
                clinicalApi.saveThresholds(input),
            ...SEND_ONCE,
            onSuccess: saved => {
                queryClient.setQueryData(
                    clinicalQueries.thresholds().queryKey,
                    saved,
                );
                askAgain(queryClient, "ews");
            },
        }),

    scheduleReview: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (input: ReviewInput) =>
                clinicalApi.scheduleReview(input),
            ...SEND_ONCE,
            onSuccess: () => askAgain(queryClient, "reviews"),
        }),
    updateReview: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: ReviewInput) =>
                clinicalApi.updateReview(id, input),
            ...SEND_ONCE,
            onSuccess: saved => showRecord(queryClient, "reviews", id, saved),
        }),
    completeReview: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (note: string) => clinicalApi.completeReview(id, note),
            ...SEND_ONCE,
            onSuccess: saved => showRecord(queryClient, "reviews", id, saved),
        }),

    /** People & Care lists the same devices, so it reloads them too. */
    linkDevice: (queryClient: QueryClient, patientId: string) =>
        mutationOptions({
            mutationFn: (input: DeviceInput) =>
                clinicalApi.linkDevice(patientId, input),
            ...SEND_ONCE,
            onSuccess: () => {
                askAgain(queryClient, "devices");
                void queryClient.invalidateQueries({
                    queryKey: patientsKeys.part(patientId, "devices"),
                });
            },
        }),
    setInactivity: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (hours: number) => clinicalApi.setInactivity(id, hours),
            ...SEND_ONCE,
            onSuccess: saved => showRecord(queryClient, "devices", id, saved),
        }),
    unlinkDevice: (
        queryClient: QueryClient,
        id: string,
        patientId: string | null,
    ) =>
        mutationOptions({
            mutationFn: () => clinicalApi.unlinkDevice(id),
            ...SEND_ONCE,
            onSuccess: () => {
                askAgain(queryClient, "devices");
                void queryClient.invalidateQueries({
                    queryKey: patientId
                        ? patientsKeys.part(patientId, "devices")
                        : patientsKeys.all,
                });
            },
        }),
};
