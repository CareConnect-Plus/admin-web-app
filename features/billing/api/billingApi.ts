import type {
    PlanRate,
    RateCounts,
    RateDetail,
    RateInput,
    RateStatus,
} from "@/features/billing/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The Billing Rates calls (spec 0025), on the platform portal only. Reading
 * needs `SUBSCRIPTION_BILLING.read`, and setting or cancelling a rate needs
 * `SUBSCRIPTION_BILLING.write`.
 */
const RATES = "/api/v1/admin/sys/billing-rates";
const PAGE_SIZE = 100;

const rateUrl = (planId: string) => `${RATES}/${encodeURIComponent(planId)}`;

/** The contract lets an empty rate be left out, so it becomes null here. */
const toDetail = (wire: RateDetail): RateDetail => ({
    ...wire,
    current: wire.current ?? null,
    scheduled: wire.scheduled ?? null,
});

/** Every rate with this status. There is at most one for each plan. */
async function everyRate(status: RateStatus, signal?: AbortSignal) {
    const rates: PlanRate[] = [];
    for (let page = 0, pages = 1; page < pages; page += 1) {
        const { data } = await apiClient.get<Page<PlanRate>>(RATES, {
            params: { status, page, size: PAGE_SIZE },
            signal,
        });
        rates.push(...data.items);
        pages = data.totalPages;
    }
    return rates;
}

export const billingApi = {
    /**
     * Every rate in effect and every rate waiting. The endpoint lists one
     * status at a time, and the page shows both together.
     */
    async rates(signal?: AbortSignal) {
        const [active, scheduled] = await Promise.all([
            everyRate("ACTIVE", signal),
            everyRate("SCHEDULED", signal),
        ]);
        return { active, scheduled };
    },

    /** The figures above the table. */
    async summary(signal?: AbortSignal): Promise<RateCounts> {
        const { data } = await apiClient.get<RateCounts>(`${RATES}/summary`, {
            signal,
        });
        return data;
    },

    async detail(planId: string, signal?: AbortSignal): Promise<RateDetail> {
        const { data } = await apiClient.get<RateDetail>(rateUrl(planId), {
            signal,
        });
        return toDetail(data);
    },

    /**
     * Sets a plan's first rate or its next one. A date after today waits. 409
     * `ALREADY_SCHEDULED` when another change is waiting.
     */
    async configure(planId: string, input: RateInput): Promise<RateDetail> {
        const { data } = await apiClient.post<RateDetail>(
            rateUrl(planId),
            input,
        );
        return toDetail(data);
    },

    /** The rate in effect stays as it is. */
    async cancelScheduled(planId: string): Promise<RateDetail> {
        const { data } = await apiClient.delete<RateDetail>(
            `${rateUrl(planId)}/scheduled`,
        );
        return toDetail(data);
    },
};
