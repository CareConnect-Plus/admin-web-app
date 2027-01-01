import type { RenewalCounts, RenewalRow } from "@/features/renewals/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The Subscription Renewals calls (spec 0021), on the platform portal only.
 * Both need `SUBSCRIPTION_BILLING.read`. Extending a renewal and recording a
 * payment belong to one tenant, so they are in `tenantsApi`.
 */
const RENEWALS = "/api/v1/admin/sys/renewals";

/** The tabs the API knows. It decides which statuses each one holds. */
export type RenewalTab =
    "ALL" | "ACTIVE" | "PENDING" | "OVERDUE" | "EXPIRING_SOON";

export type RenewalListParams = {
    tab: RenewalTab;
    search?: string;
    /** 0 based, as the API counts. */
    page: number;
    size: number;
};

export const renewalsApi = {
    /** One page of subscriptions, soonest renewal first. */
    async list(
        params: RenewalListParams,
        signal?: AbortSignal,
    ): Promise<Page<RenewalRow>> {
        const { data } = await apiClient.get<Page<RenewalRow>>(RENEWALS, {
            params,
            signal,
        });
        return data;
    },

    /** The figures above the table. */
    async summary(signal?: AbortSignal): Promise<RenewalCounts> {
        const { data } = await apiClient.get<RenewalCounts>(
            `${RENEWALS}/summary`,
            { signal },
        );
        return data;
    },
};
