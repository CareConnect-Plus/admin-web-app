import type { Plan, PlanCounts, PlanInput } from "@/features/plans/types";
import { apiClient } from "@/lib/api/client";

/*
 * The Subscription Plans calls (spec 0022), on the platform portal only.
 * Reading needs `SUBSCRIPTION_BILLING.read`, and changing a plan needs
 * `SUBSCRIPTION_BILLING.write`. The price is set under billing rates.
 */
const PLANS = "/api/v1/admin/sys/plans";

export const plansApi = {
    /** Active and archived plans. Not paged. */
    async list(signal?: AbortSignal): Promise<Plan[]> {
        const { data } = await apiClient.get<Plan[]>(PLANS, {
            params: { status: "ALL" },
            signal,
        });
        return data;
    },

    /** The figures above the cards. */
    async summary(signal?: AbortSignal): Promise<PlanCounts> {
        const { data } = await apiClient.get<PlanCounts>(`${PLANS}/summary`, {
            signal,
        });
        return data;
    },

    async detail(id: string, signal?: AbortSignal): Promise<Plan> {
        const { data } = await apiClient.get<Plan>(`${PLANS}/${id}`, {
            signal,
        });
        return data;
    },

    async create(input: PlanInput): Promise<Plan> {
        const { data } = await apiClient.post<Plan>(PLANS, input);
        return data;
    },

    /** Applies at once to every organisation on the plan. */
    async update(id: string, input: PlanInput): Promise<Plan> {
        const { data } = await apiClient.put<Plan>(`${PLANS}/${id}`, input);
        return data;
    },

    /** Organisations on the plan stay on it. */
    async archive(id: string): Promise<Plan> {
        const { data } = await apiClient.post<Plan>(`${PLANS}/${id}/archive`);
        return data;
    },

    async restore(id: string): Promise<Plan> {
        const { data } = await apiClient.post<Plan>(`${PLANS}/${id}/restore`);
        return data;
    },
};
