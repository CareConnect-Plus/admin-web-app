import type {
    Activity,
    Certificate,
    Competency,
    Invitation,
    PayoutFrequency,
    StaffCreated,
    StaffDetail,
    StaffInput,
    StaffRole,
    StaffRow,
    StaffStatus,
    StaffStatusInput,
    StaffSummary,
    StaffType,
    StaffTypeInput,
    StaffTypeStatus,
    StaffTypeSummary,
    Wallet,
} from "@/features/staff/types";
import { apiClient } from "@/lib/api/client";
import type { IsoDate, Page } from "@/lib/api/types";

/* The staff and staff type calls (spec 0012), for the tenant portal only. */
const path = (...parts: string[]) =>
    ["/api/v1/admin/tenant/staff", ...parts.map(encodeURIComponent)].join("/");

/** `page` counts from 0. */
type Paging = { page: number; size: number };
export type StaffListParams = Paging & {
    role?: StaffRole;
    status?: StaffStatus;
    search?: string;
    staffTypeId?: string;
    payBandId?: string;
    /** The days they were added, both included. */
    from?: IsoDate;
    to?: IsoDate;
};
export type StaffTypeListParams = Paging & {
    status?: StaffTypeStatus | "ALL";
    search?: string;
};

async function get<T>(url: string, signal?: AbortSignal, params?: object) {
    const { data } = await apiClient.get<T>(url, { params, signal });
    return data;
}
async function post<T>(url: string, body: object = {}) {
    const { data } = await apiClient.post<T>(url, body);
    return data;
}
async function put<T>(url: string, body: object) {
    const { data } = await apiClient.put<T>(url, body);
    return data;
}

/** Drops `devInviteLink` here, so nothing can show, log or cache it. */
const toInvitation = (created: StaffCreated): Invitation => ({
    id: created.staff?.staff?.id ?? null,
    emailSent: created.emailSent,
    inviteExpiresAt: created.inviteExpiresAt ?? null,
});

export const staffApi = {
    list: (params: StaffListParams, signal?: AbortSignal) =>
        get<Page<StaffRow>>(path(), signal, params),
    summary: (signal?: AbortSignal) =>
        get<StaffSummary>(path("summary"), signal),
    detail: (id: string, signal?: AbortSignal) =>
        get<StaffDetail>(path(id), signal),
    create: async (input: StaffInput) =>
        toInvitation(await post<StaffCreated>(path(), input)),
    /** Takes the whole form. Email and role go back unchanged. */
    update: (id: string, input: StaffInput) =>
        put<StaffDetail>(path(id), input),
    /** 409 `ACTIVE_VISIT` while they are on a visit. */
    suspend: (id: string, input: StaffStatusInput) =>
        post<StaffDetail>(path(id, "suspend"), input),
    /** Cannot be undone. */
    deactivate: (id: string, input: StaffStatusInput) =>
        post<StaffDetail>(path(id, "deactivate"), input),
    /** Lifts a suspension, or cancels a change that is still scheduled. */
    reactivate: (id: string) => post<StaffDetail>(path(id, "reactivate")),
    /** The earlier link stops working. */
    resendInvitation: async (id: string) =>
        toInvitation(
            await post<StaffCreated>(path(id, "invitation", "resend")),
        ),
    cancelInvitation: async (id: string) => {
        await apiClient.delete(path(id, "invitation"));
    },

    activity: (id: string, signal?: AbortSignal) =>
        get<Activity[]>(path(id, "activity"), signal),
    competencies: (id: string, signal?: AbortSignal) =>
        get<Competency[]>(path(id, "competencies"), signal),
    certificates: (id: string, signal?: AbortSignal) =>
        get<Certificate[]>(path(id, "certificates"), signal),
    /** Carers only. */
    wallet: (id: string, signal?: AbortSignal) =>
        get<Wallet>(path(id, "wallet"), signal),
    /** 409 `NO_BANK_ACCOUNT` until the carer adds one. */
    setPayoutFrequency: (id: string, frequency: PayoutFrequency) =>
        put<Wallet>(path(id, "payout-schedule"), { frequency }),

    types: (params: StaffTypeListParams, signal?: AbortSignal) =>
        get<Page<StaffType>>(path("types"), signal, params),
    typeSummary: (signal?: AbortSignal) =>
        get<StaffTypeSummary>(path("types", "summary"), signal),
    type: (id: string, signal?: AbortSignal) =>
        get<StaffType>(path("types", id), signal),
    createType: (input: StaffTypeInput) =>
        post<StaffType>(path("types"), input),
    updateType: (id: string, input: StaffTypeInput) =>
        put<StaffType>(path("types", id), input),
    archiveType: (id: string) => post<StaffType>(path("types", id, "archive")),
    typeActivity: (id: string, signal?: AbortSignal) =>
        get<Activity[]>(path("types", id, "activity"), signal),
};
