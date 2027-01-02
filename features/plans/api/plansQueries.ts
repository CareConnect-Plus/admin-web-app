import {
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { plansApi } from "@/features/plans/api/plansApi";
import type { PlanInput, PlanStatus } from "@/features/plans/types";
import { tenantsKeys } from "@/features/tenants/api/tenantsQueries";

/** Query keys for plans, rooted at `["plans"]`. */
export const plansKeys = {
    all: ["plans"] as const,
    list: () => [...plansKeys.all, "list"] as const,
    summary: () => [...plansKeys.all, "summary"] as const,
};

export const plansQueries = {
    list: () =>
        queryOptions({
            queryKey: plansKeys.list(),
            queryFn: ({ signal }) => plansApi.list(signal),
        }),
    /** Never fresh: assigning a plan to a tenant changes the revenue. */
    summary: () =>
        queryOptions({
            queryKey: plansKeys.summary(),
            queryFn: ({ signal }) => plansApi.summary(signal),
            staleTime: 0,
        }),
};

/** Reads the plans and the figures again. */
export const refreshPlans = (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: plansKeys.all });

/** After an edit. Tenant pages show the plan's name and limits too. */
export const refreshEditedPlan = (queryClient: QueryClient) => {
    void queryClient.invalidateQueries({ queryKey: tenantsKeys.all });
    return refreshPlans(queryClient);
};

/*
 * One mutation for each action. Each success returns its refetch, so a dialog
 * closes on fresh data. None toasts by itself: they are sent through
 * `lib/saving.ts`, which tells the admin what went wrong.
 */
export const plansMutations = {
    create: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (input: PlanInput) => plansApi.create(input),
            meta: { toast: false },
            onSuccess: () => refreshPlans(queryClient),
        }),
    update: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: ({ id, input }: { id: string; input: PlanInput }) =>
                plansApi.update(id, input),
            meta: { toast: false },
            onSuccess: () => refreshEditedPlan(queryClient),
        }),
    setStatus: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: ({ id, status }: { id: string; status: PlanStatus }) =>
                status === "ACTIVE"
                    ? plansApi.restore(id)
                    : plansApi.archive(id),
            meta: { toast: false },
            onSuccess: () => refreshPlans(queryClient),
        }),
};
