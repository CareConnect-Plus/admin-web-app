import type {
    PlatformTenantStatus,
    TenantCounts,
} from "@/features/dashboard/types";
import type { TenantVersion } from "@/features/tenants/safety";
import type {
    ExtendRenewalInput,
    ProvisionTenantInput,
    RecordPaymentInput,
    Subscription,
    SubscriptionInput,
    Tenant,
    TenantDetail,
    TenantInput,
    TenantProvisioned,
    TenantStatusInput,
    TenantSummary,
} from "@/features/tenants/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The Tenant Management calls (spec 0029). The path is fixed to the platform
 * prefix, not `adminPath`: the tenant portal has no tenants. Setting an admin's
 * password has no screen, so no call either.
 */
const TENANTS = "/api/v1/admin/sys/tenants";
/** The page size for reading every tenant. */
const READ_ALL_SIZE = 100;
const path = (tenantId: string, ...rest: string[]) =>
    [TENANTS, encodeURIComponent(tenantId), ...rest].join("/");

export type TenantListParams = {
    /** Leave out for every status. */
    status?: PlatformTenantStatus;
    /** A plan code. */
    plan?: string;
    search?: string;
    /** 0 based, as the API counts. */
    page: number;
    size: number;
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

export const tenantsApi = {
    list: (params: TenantListParams, signal?: AbortSignal) =>
        get<Page<Tenant>>(`${TENANTS}/directory`, signal, params),
    /** Every organisation, for a picker. */
    async everyone(signal?: AbortSignal): Promise<Tenant[]> {
        const tenants: Tenant[] = [];
        for (let page = 0, pages = 1; page < pages; page += 1) {
            const data = await tenantsApi.list(
                { page, size: READ_ALL_SIZE },
                signal,
            );
            tenants.push(...data.items);
            pages = data.totalPages;
        }
        return tenants;
    },
    summary: (signal?: AbortSignal) =>
        get<TenantCounts>(`${TENANTS}/summary`, signal),
    detail: (id: string, signal?: AbortSignal) =>
        get<TenantDetail>(path(id), signal),
    subscription: (id: string, signal?: AbortSignal) =>
        get<Subscription>(path(id, "subscription"), signal),

    /** Both reads at once, for a check just before a save. */
    version: async (
        id: string,
        signal?: AbortSignal,
    ): Promise<TenantVersion> => {
        const [detail, subscription] = await Promise.all([
            tenantsApi.detail(id, signal),
            tenantsApi.subscription(id, signal),
        ]);
        return { detail, subscription };
    },

    /** Without a password, the API emails the admin an invitation. */
    provision: (input: ProvisionTenantInput) =>
        post<TenantProvisioned>(`${TENANTS}/provision`, input),
    /** 409 `SUBDOMAIN_IN_USE`. */
    update: (id: string, input: TenantInput) =>
        put<TenantDetail>(path(id), input),
    /** Replaces the whole configuration. A limit left out uses the plan's. */
    configure: (id: string, input: SubscriptionInput) =>
        put<Subscription>(path(id, "subscription"), input),
    /** 409 `RENEWAL_NOT_SET` until the subscription is configured. */
    extendRenewal: (id: string, input: ExtendRenewalInput) =>
        post<Subscription>(path(id, "renewal", "extend"), input),
    /** Moves the renewal date on by one billing cycle. Never send it twice. */
    recordPayment: (id: string, input: RecordPaymentInput) =>
        post<Subscription>(path(id, "renewal", "payment"), input),
    suspend: (id: string, input: TenantStatusInput) =>
        post<TenantSummary>(path(id, "suspend"), input),
    activate: (id: string) => post<TenantSummary>(path(id, "activate")),
    /** Cannot be undone. */
    deactivate: (id: string, input: TenantStatusInput) =>
        post<TenantDetail>(path(id, "deactivate"), input),
};
