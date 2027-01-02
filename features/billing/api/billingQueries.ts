import {
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { billingApi } from "@/features/billing/api/billingApi";
import type { RateDetail, RateInput } from "@/features/billing/types";
import { refreshEditedPlan } from "@/features/plans/api/plansQueries";

/** Query keys for billing rates, rooted at `["billing"]`. */
export const billingKeys = {
    all: ["billing"] as const,
    rates: () => [...billingKeys.all, "rates"] as const,
    summary: () => [...billingKeys.all, "summary"] as const,
    detail: (planId: string) => [...billingKeys.all, "detail", planId] as const,
};

/*
 * Never fresh: plans are renamed and tenants are moved elsewhere, and a waiting
 * rate takes effect by itself when its day comes.
 */
export const billingQueries = {
    rates: () =>
        queryOptions({
            queryKey: billingKeys.rates(),
            queryFn: ({ signal }) => billingApi.rates(signal),
            staleTime: 0,
        }),
    summary: () =>
        queryOptions({
            queryKey: billingKeys.summary(),
            queryFn: ({ signal }) => billingApi.summary(signal),
            staleTime: 0,
        }),
    detail: (planId: string) =>
        queryOptions({
            queryKey: billingKeys.detail(planId),
            queryFn: ({ signal }) => billingApi.detail(planId, signal),
            staleTime: 0,
        }),
};

/** Reads the rates again, and the plan and tenant pages that show a price. */
export const refreshRates = (queryClient: QueryClient) => {
    void refreshEditedPlan(queryClient);
    return queryClient.invalidateQueries({ queryKey: billingKeys.all });
};

/**
 * Shows the rate the API answered with, also when the refetch then fails.
 * React Query tells the page about new data in a timer of its own. Waiting for
 * one more lets the page draw its new button before a dialog closes and gives
 * focus back, so focus never goes to a button that is about to disappear.
 */
const showAnswer = async (
    queryClient: QueryClient,
    planId: string,
    answer: RateDetail,
) => {
    queryClient.setQueryData(billingKeys.detail(planId), answer);
    await refreshRates(queryClient);
    await new Promise(resolve => setTimeout(resolve));
};

/*
 * Each success returns its refetch, so a dialog closes on fresh data. None
 * toasts by itself: they are sent through `lib/saving.ts`.
 */
export const billingMutations = {
    configure: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: ({
                planId,
                input,
            }: {
                planId: string;
                input: RateInput;
            }) => billingApi.configure(planId, input),
            meta: { toast: false },
            onSuccess: (answer, { planId }) =>
                showAnswer(queryClient, planId, answer),
        }),
    cancelScheduled: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (planId: string) => billingApi.cancelScheduled(planId),
            meta: { toast: false },
            onSuccess: (answer, planId) =>
                showAnswer(queryClient, planId, answer),
        }),
};
