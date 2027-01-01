import type { Plan } from "@/features/plans/types";
import { apiClient } from "@/lib/api/client";

/*
 * The plan calls Tenant Management needs (spec 0029). The Subscription Plans
 * page (spec 0022) is not connected yet and adds the rest here. Needs
 * `SUBSCRIPTION_BILLING.read`.
 */
const PLANS = "/api/v1/admin/sys/plans";

export const plansApi = {
    /** Active and archived plans. Not paged. */
    list: async (signal?: AbortSignal) => {
        const { data } = await apiClient.get<Plan[]>(PLANS, {
            params: { status: "ALL" },
            signal,
        });
        return data;
    },
};
