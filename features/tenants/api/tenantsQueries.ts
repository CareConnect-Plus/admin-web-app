import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import {
    tenantsApi,
    type TenantListParams,
} from "@/features/tenants/api/tenantsApi";
import type { TenantVersion } from "@/features/tenants/safety";
import type {
    ExtendRenewalInput,
    ProvisionTenantInput,
    RecordPaymentInput,
    SubscriptionInput,
    TenantInput,
    TenantStatusInput,
} from "@/features/tenants/types";
import { isRetryable } from "@/lib/api/errors";

/** Query keys for Tenant Management, rooted at `["tenants"]`. */
export const tenantsKeys = {
    all: ["tenants"] as const,
    summary: () => [...tenantsKeys.all, "summary"] as const,
    list: (params: TenantListParams) =>
        [...tenantsKeys.all, "list", params] as const,
    everyone: () => [...tenantsKeys.all, "everyone"] as const,
    detail: (id: string) => [...tenantsKeys.all, "detail", id] as const,
    subscription: (id: string) =>
        [...tenantsKeys.all, "subscription", id] as const,
};

export const tenantsQueries = {
    summary: () =>
        queryOptions({
            queryKey: tenantsKeys.summary(),
            queryFn: ({ signal }) => tenantsApi.summary(signal),
        }),
    /** Keeps the previous page on screen while the next one loads. */
    list: (params: TenantListParams) =>
        queryOptions({
            queryKey: tenantsKeys.list(params),
            queryFn: ({ signal }) => tenantsApi.list(params, signal),
            placeholderData: keepPreviousData,
        }),
    everyone: () =>
        queryOptions({
            queryKey: tenantsKeys.everyone(),
            queryFn: ({ signal }) => tenantsApi.everyone(signal),
        }),
    detail: (id: string) =>
        queryOptions({
            queryKey: tenantsKeys.detail(id),
            queryFn: ({ signal }) => tenantsApi.detail(id, signal),
        }),
    subscription: (id: string) =>
        queryOptions({
            queryKey: tenantsKeys.subscription(id),
            queryFn: ({ signal }) => tenantsApi.subscription(id, signal),
        }),
    /**
     * One read for one opening of a dialog. Outside `["tenants"]` and never
     * stale, so nothing refreshes it while the admin decides. The page behind
     * shows it too, so the two never disagree.
     */
    opening: (id: string, turn: number) =>
        queryOptions({
            queryKey: ["tenantOpening", id, turn],
            queryFn: async ({ signal, client }) => {
                const now = await tenantsApi.version(id, signal);
                showVersion(client, id, now);
                return now;
            },
            staleTime: Infinity,
            gcTime: 0,
        }),
};

/** Puts a fresh read behind the page, after a check found a change. */
export function showVersion(
    queryClient: QueryClient,
    id: string,
    { detail, subscription }: TenantVersion,
) {
    queryClient.setQueryData(tenantsQueries.detail(id).queryKey, detail);
    queryClient.setQueryData(
        tenantsQueries.subscription(id).queryKey,
        subscription,
    );
}

/**
 * Every change reaches the list, the figures and both detail responses, so
 * each one refetches them all. Returned, so a dialog closes on fresh data.
 */
export const refreshTenants = (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: tenantsKeys.all });

/**
 * A lost answer may hide a change that was made, so that refetches too. Not
 * returned, so the admin is told at once.
 */
const refreshAfter = (queryClient: QueryClient) => ({
    onSuccess: () => refreshTenants(queryClient),
    onError: (error: unknown) => {
        if (isRetryable(error)) void refreshTenants(queryClient);
    },
});

/**
 * One mutation for each action. A failed one toasts the server's message,
 * except on the two forms, which put a taken subdomain beside its field, and
 * Record Payment, which must check first when the answer is lost.
 */
export const tenantsMutations = {
    provision: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (input: ProvisionTenantInput) =>
                tenantsApi.provision(input),
            meta: { toast: false },
            ...refreshAfter(queryClient),
        }),
    update: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: TenantInput) => tenantsApi.update(id, input),
            meta: { toast: false },
            ...refreshAfter(queryClient),
        }),
    configure: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: SubscriptionInput) =>
                tenantsApi.configure(id, input),
            ...refreshAfter(queryClient),
        }),
    extendRenewal: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: ExtendRenewalInput) =>
                tenantsApi.extendRenewal(id, input),
            ...refreshAfter(queryClient),
        }),
    recordPayment: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: RecordPaymentInput) =>
                tenantsApi.recordPayment(id, input),
            meta: { toast: false },
            ...refreshAfter(queryClient),
        }),
    suspend: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: TenantStatusInput) =>
                tenantsApi.suspend(id, input),
            ...refreshAfter(queryClient),
        }),
    activate: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: () => tenantsApi.activate(id),
            ...refreshAfter(queryClient),
        }),
    deactivate: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: TenantStatusInput) =>
                tenantsApi.deactivate(id, input),
            ...refreshAfter(queryClient),
        }),
};
