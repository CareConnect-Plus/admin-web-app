import { http, HttpResponse } from "msw/http";

import type {
    PlanRate,
    RateCounts,
    RateDetail,
    RateInput,
} from "@/features/billing/types";
import type { Plan } from "@/features/plans/types";
import { apiUrl } from "@/lib/api/url";
import type { Page } from "@/lib/api/types";
import { toIsoDate } from "@/lib/format";
import { mockCaller, requirePermission, type Caller } from "@/mocks/caller";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `billingRates` group (spec 0025), backed by the mock store. Every
 * line here fakes a backend rule (`STUB:`).
 */

type Answer = (call: {
    request: Request;
    planId: string;
    caller: Caller;
}) => Response | object | Promise<Response | object>;

/** One endpoint, for a platform admin who may read or change rates. */
function on(method: "get" | "post" | "delete", path: string, answer: Answer) {
    return http[method](
        apiUrl(`/api/v1/admin/sys/billing-rates${path}`),
        async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, "PLATFORM");
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                method === "get"
                    ? "SUBSCRIPTION_BILLING.read"
                    : "SUBSCRIPTION_BILLING.write",
            );
            if (denied) return denied;
            const body = await answer({
                request,
                planId: String(params.planId),
                caller: auth.caller,
            });
            return body instanceof Response ? body : HttpResponse.json(body);
        },
    );
}

const findPlan = (id: string | null) =>
    getMockStore().plans.find(plan => plan.id === id);
const withName = (rate: PlanRate): PlanRate => ({
    ...rate,
    planName: findPlan(rate.planId)?.name ?? rate.planName,
});
const ratesOf = (planId: string) =>
    getMockStore()
        .billingRates.filter(rate => rate.planId === planId)
        .map(withName);

const notFound = () =>
    apiError(404, "PLAN_NOT_FOUND", "This plan does not exist."); // ASSUMED: error code

function detailOf(plan: Plan): RateDetail {
    const history = ratesOf(plan.id);
    const withStatus = (status: PlanRate["status"]) =>
        history.find(rate => rate.status === status) ?? null;
    return {
        plan,
        current: withStatus("ACTIVE"),
        scheduled: withStatus("SCHEDULED"),
        history,
    };
}

const list: Answer = ({ request }) => {
    const query = new URL(request.url).searchParams;
    const status = query.get("status") ?? "ACTIVE";
    const from = query.get("from") ?? "";
    const to = query.get("to") ?? "9999";
    const page = Number(query.get("page") ?? 0);
    const size = Number(query.get("size") ?? 10);
    const found = getMockStore().billingRates.filter(
        rate =>
            (status === "ALL" || rate.status === status) &&
            (rate.effectiveDate ?? "") >= from &&
            (rate.effectiveDate ?? "") <= to,
    );
    return {
        items: found.slice(page * size, (page + 1) * size).map(withName),
        page,
        size,
        totalItems: found.length,
        totalPages: Math.ceil(found.length / size),
    } satisfies Page<PlanRate>;
};

const summary: Answer = () => {
    const { billingRates } = getMockStore();
    const waiting = billingRates.filter(rate => rate.status === "SCHEDULED");
    return {
        configuredPlans: billingRates.filter(r => r.status === "ACTIVE").length,
        scheduledChanges: waiting.length,
        affectedTenants: waiting.reduce(
            (sum, rate) => sum + (findPlan(rate.planId)?.assignedTenants ?? 0),
            0,
        ),
    } satisfies RateCounts;
};

const configure: Answer = async ({ request, planId, caller }) => {
    const plan = findPlan(planId);
    if (!plan) return notFound();
    const input = await readJson<RateInput>(request);
    const today = toIsoDate(new Date());
    const effectiveDate = input.effectiveDate ?? today;
    if (input.monthlyFee == null || input.annualFee == null)
        return apiError(
            400,
            "VALIDATION_ERROR", // ASSUMED: error code
            "Enter the monthly fee and the annual fee.",
        );
    if (effectiveDate < today)
        return apiError(
            400,
            "VALIDATION_ERROR", // ASSUMED: error code
            "The effective date must be today or later.",
        );
    if (detailOf(plan).scheduled)
        return apiError(
            409,
            "ALREADY_SCHEDULED",
            "A rate change is already scheduled for this plan.",
        );

    const store = getMockStore();
    const later = effectiveDate > today;
    const next: PlanRate = {
        id: crypto.randomUUID(),
        planId,
        planName: plan.name,
        monthlyFee: input.monthlyFee,
        annualFee: input.annualFee,
        overagePerPatient: input.overagePerPatient ?? null,
        overagePerCarer: input.overagePerCarer ?? null,
        effectiveDate,
        status: later ? "SCHEDULED" : "ACTIVE",
        updatedByName: caller.fullName,
        updatedAt: new Date().toISOString(),
    };
    const before = later
        ? store.billingRates
        : store.billingRates.map(rate =>
              rate.planId === planId && rate.status === "ACTIVE"
                  ? { ...rate, status: "SUPERSEDED" as const }
                  : rate,
          );
    store.billingRates = [next, ...before];
    if (!later)
        store.plans = store.plans.map(old =>
            old.id === planId
                ? {
                      ...old,
                      monthlyFee: next.monthlyFee,
                      annualFee: next.annualFee,
                  }
                : old,
        );
    return detailOf(findPlan(planId) ?? plan);
};

const cancelScheduled: Answer = ({ planId }) => {
    const plan = findPlan(planId);
    if (!plan) return notFound();
    if (!detailOf(plan).scheduled)
        return apiError(
            409, // ASSUMED: status and error code
            "NOTHING_SCHEDULED",
            "No rate change is scheduled for this plan.",
        );
    const store = getMockStore();
    store.billingRates = store.billingRates.filter(
        rate => rate.planId !== planId || rate.status !== "SCHEDULED",
    );
    return detailOf(plan);
};

// The fixed path comes before `/:planId`, which would also match it.
export const billingRatesHandlers = [
    on("get", "", list),
    on("get", "/summary", summary),
    on("get", "/:planId", ({ planId }) => {
        const plan = findPlan(planId);
        return plan ? detailOf(plan) : notFound();
    }),
    on("post", "/:planId", configure),
    on("delete", "/:planId/scheduled", cancelScheduled),
];
