import {
    hashKey,
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { financeKeys } from "@/features/finance/api/financeQueries";
import { pickersKeys } from "@/features/pickers/api/pickersQueries";
import {
    staffApi,
    type StaffListParams,
    type StaffTypeListParams,
} from "@/features/staff/api/staffApi";
import { SUGGESTION_TYPES } from "@/features/staff/rules";
import type {
    PayoutFrequency,
    StaffDetail,
    StaffInput,
    StaffStatusInput,
    StaffType,
    StaffTypeInput,
    Wallet,
} from "@/features/staff/types";

type PersonPart = "activity" | "competencies" | "certificates" | "wallet";

/** Query keys for Staff Management, rooted at `["staff"]`. */
export const staffKeys = {
    all: ["staff"] as const,
    summary: () => [...staffKeys.all, "summary"] as const,
    list: (params: StaffListParams) =>
        [...staffKeys.all, "list", params] as const,
    /** One person, and everything read about them. */
    person: (id: string) => [...staffKeys.all, "person", id] as const,
    detail: (id: string) => [...staffKeys.person(id), "detail"] as const,
    part: (id: string, part: PersonPart) =>
        [...staffKeys.person(id), part] as const,
    typeSummary: () => [...staffKeys.all, "typeSummary"] as const,
    types: (params: StaffTypeListParams) =>
        [...staffKeys.all, "types", params] as const,
    type: (id: string) => [...staffKeys.all, "type", id, "detail"] as const,
    typeActivity: (id: string) =>
        [...staffKeys.all, "type", id, "activity"] as const,
};

/** Never fresh: opening a page always asks again. There is no timer. */
const LIVE = { staleTime: 0 } as const;
/** Every list keeps the previous page on screen while the next one loads. */
const LIST = { ...LIVE, placeholderData: keepPreviousData } as const;

export const staffQueries = {
    summary: () =>
        queryOptions({
            queryKey: staffKeys.summary(),
            queryFn: ({ signal }) => staffApi.summary(signal),
            ...LIVE,
        }),
    list: (params: StaffListParams) =>
        queryOptions({
            queryKey: staffKeys.list(params),
            queryFn: ({ signal }) => staffApi.list(params, signal),
            ...LIST,
        }),
    detail: (id: string) =>
        queryOptions({
            queryKey: staffKeys.detail(id),
            queryFn: ({ signal }) => staffApi.detail(id, signal),
            ...LIVE,
        }),
    activity: (id: string) =>
        queryOptions({
            queryKey: staffKeys.part(id, "activity"),
            queryFn: ({ signal }) => staffApi.activity(id, signal),
            ...LIVE,
        }),
    competencies: (id: string) =>
        queryOptions({
            queryKey: staffKeys.part(id, "competencies"),
            queryFn: ({ signal }) => staffApi.competencies(id, signal),
            ...LIVE,
        }),
    certificates: (id: string) =>
        queryOptions({
            queryKey: staffKeys.part(id, "certificates"),
            queryFn: ({ signal }) => staffApi.certificates(id, signal),
            ...LIVE,
        }),
    wallet: (id: string) =>
        queryOptions({
            queryKey: staffKeys.part(id, "wallet"),
            queryFn: ({ signal }) => staffApi.wallet(id, signal),
            ...LIVE,
        }),

    typeSummary: () =>
        queryOptions({
            queryKey: staffKeys.typeSummary(),
            queryFn: ({ signal }) => staffApi.typeSummary(signal),
            ...LIVE,
        }),
    types: (params: StaffTypeListParams) =>
        queryOptions({
            queryKey: staffKeys.types(params),
            queryFn: ({ signal }) => staffApi.types(params, signal),
            ...LIST,
        }),
    /** Every staff type, to suggest competencies from. */
    allTypes: () =>
        queryOptions({
            queryKey: staffKeys.types({
                status: "ALL",
                page: 0,
                size: SUGGESTION_TYPES,
            }),
            queryFn: ({ signal }) =>
                staffApi.types(
                    { status: "ALL", page: 0, size: SUGGESTION_TYPES },
                    signal,
                ),
            ...LIVE,
        }),
    type: (id: string) =>
        queryOptions({
            queryKey: staffKeys.type(id),
            queryFn: ({ signal }) => staffApi.type(id, signal),
            ...LIVE,
        }),
    typeActivity: (id: string) =>
        queryOptions({
            queryKey: staffKeys.typeActivity(id),
            queryFn: ({ signal }) => staffApi.typeActivity(id, signal),
            ...LIVE,
        }),
};

/** What else a save changes: dropdowns, and the pay bands that count staff. */
const ALSO = [
    pickersKeys.options("staff-types"),
    pickersKeys.options("supervisors"),
    pickersKeys.options("carers"),
    financeKeys.section("payBands"),
];

/**
 * Asks again for everything a save may have changed. `but` is the record the
 * save itself answered with, or null when nothing came back.
 */
export function askAgain(
    queryClient: QueryClient,
    but: readonly unknown[] | null = null,
) {
    const keep = but && hashKey(but);
    void queryClient.invalidateQueries({
        queryKey: staffKeys.all,
        predicate: query => query.queryHash !== keep,
    });
    for (const queryKey of ALSO)
        void queryClient.invalidateQueries({ queryKey });
}

/**
 * Shows a record at once, whether we saved it or just read it, and asks for
 * the rest again. A read already on its way is dropped: it may be older.
 */
async function show<Data>(
    queryClient: QueryClient,
    queryKey: readonly unknown[],
    record: Data,
) {
    await queryClient.cancelQueries({ queryKey, exact: true });
    queryClient.setQueryData(queryKey, record);
    askAgain(queryClient, queryKey);
}
export const showStaff = (client: QueryClient, id: string, now: StaffDetail) =>
    show(client, staffKeys.detail(id), now);
export const showWallet = (client: QueryClient, id: string, now: Wallet) =>
    show(client, staffKeys.part(id, "wallet"), now);
export const showType = (client: QueryClient, id: string, now: StaffType) =>
    show(client, staffKeys.type(id), now);

/*
 * The screens say what went wrong themselves, so no mutation toasts. Each one
 * is sent at once or fails, and never again on its own (AC-6).
 */
const SEND_ONCE = { meta: { toast: false }, networkMode: "always" } as const;

export const staffMutations = {
    create: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (input: StaffInput) => staffApi.create(input),
            ...SEND_ONCE,
            onSuccess: () => askAgain(queryClient),
        }),
    update: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: StaffInput) => staffApi.update(id, input),
            ...SEND_ONCE,
            onSuccess: saved => showStaff(queryClient, id, saved),
        }),
    suspend: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: StaffStatusInput) =>
                staffApi.suspend(id, input),
            ...SEND_ONCE,
            onSuccess: saved => showStaff(queryClient, id, saved),
        }),
    deactivate: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: StaffStatusInput) =>
                staffApi.deactivate(id, input),
            ...SEND_ONCE,
            onSuccess: saved => showStaff(queryClient, id, saved),
        }),
    reactivate: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: () => staffApi.reactivate(id),
            ...SEND_ONCE,
            onSuccess: saved => showStaff(queryClient, id, saved),
        }),
    resendInvitation: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: () => staffApi.resendInvitation(id),
            ...SEND_ONCE,
            onSuccess: () => askAgain(queryClient),
        }),
    /** The caller leaves the page and then drops the record. */
    cancelInvitation: (id: string) =>
        mutationOptions({
            mutationFn: () => staffApi.cancelInvitation(id),
            ...SEND_ONCE,
        }),
    setPayoutFrequency: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (frequency: PayoutFrequency) =>
                staffApi.setPayoutFrequency(id, frequency),
            ...SEND_ONCE,
            onSuccess: saved => showWallet(queryClient, id, saved),
        }),

    createType: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (input: StaffTypeInput) => staffApi.createType(input),
            ...SEND_ONCE,
            onSuccess: () => askAgain(queryClient),
        }),
    updateType: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: StaffTypeInput) =>
                staffApi.updateType(id, input),
            ...SEND_ONCE,
            onSuccess: saved => showType(queryClient, id, saved),
        }),
    archiveType: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: () => staffApi.archiveType(id),
            ...SEND_ONCE,
            onSuccess: saved => showType(queryClient, id, saved),
        }),
};
