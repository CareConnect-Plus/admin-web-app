import { http, HttpResponse } from "msw/http";

import { MONTHLY_REVENUE_STUB } from "@/features/plans/stubs/plans";
import type {
    Plan,
    PlanCounts,
    PlanInput,
    PlanStatus,
} from "@/features/plans/types";
import { apiUrl } from "@/lib/api/url";
import { mockCaller, requirePermission } from "@/mocks/caller";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `plans` group (spec 0022), backed by the mock store. Every line here
 * fakes a backend rule (`STUB:`).
 */

type Answer = (call: {
    request: Request;
    id: string;
}) => Response | object | Promise<Response | object>;

/** One endpoint, for a platform admin who may read or change plans. */
function on(method: "get" | "post" | "put", path: string, answer: Answer) {
    return http[method](
        apiUrl(`/api/v1/admin/sys/plans${path}`),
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
            const body = await answer({ request, id: String(params.id) });
            return body instanceof Response ? body : HttpResponse.json(body);
        },
    );
}

const find = (id: string) => getMockStore().plans.find(plan => plan.id === id);
const activePlans = () =>
    getMockStore().plans.filter(plan => plan.status === "ACTIVE");

const notFound = () =>
    apiError(404, "PLAN_NOT_FOUND", "This plan does not exist."); // ASSUMED: error code
const invalid = () =>
    apiError(400, "VALIDATION_ERROR", "Enter a name for the plan."); // ASSUMED: error code

/** What the form sent. A limit left out means no limit. */
const fieldsOf = (input: Partial<PlanInput>) => ({
    name: input.name?.trim() ?? "",
    visitHoursCap: input.visitHoursCap ?? null,
    maxCarers: input.maxCarers ?? null,
    maxPatients: input.maxPatients ?? null,
    features: input.features ?? [],
});

/** Saves the changed plan in the store and returns it. */
function change(plan: Plan, changes: Partial<Plan>): Plan {
    const store = getMockStore();
    const next = { ...plan, ...changes, updatedAt: new Date().toISOString() };
    store.plans = store.plans.map(old => (old.id === plan.id ? next : old));
    return next;
}

const create: Answer = async ({ request }) => {
    const fields = fieldsOf(await readJson<PlanInput>(request));
    if (!fields.name) return invalid();
    const store = getMockStore();
    const created: Plan = {
        ...fields,
        id: crypto.randomUUID(),
        // ASSUMED: the server makes the code from the name.
        code: fields.name.toUpperCase().replace(/[^A-Z0-9]+/g, "_"),
        status: "ACTIVE",
        monthlyFee: null,
        annualFee: null,
        assignedTenants: 0,
        createdAt: new Date().toISOString(),
        updatedAt: null,
    };
    store.plans = [created, ...store.plans];
    return HttpResponse.json(created, { status: 201 });
};

const update: Answer = async ({ request, id }) => {
    const plan = find(id);
    if (!plan) return notFound();
    const fields = fieldsOf(await readJson<PlanInput>(request));
    return fields.name ? change(plan, fields) : invalid();
};

const setStatus =
    (status: PlanStatus): Answer =>
    ({ id }) => {
        const plan = find(id);
        if (!plan) return notFound();
        if (
            status === "ARCHIVED" &&
            activePlans().every(active => active.id === id)
        )
            return apiError(
                409,
                "LAST_ACTIVE_PLAN", // ASSUMED: error code, and that the server checks
                "At least one plan must stay active.",
            );
        return change(plan, { status });
    };

// The fixed path comes before `/:id`, which would also match it.
export const plansHandlers = [
    on("get", "", ({ request }) => {
        const status = new URL(request.url).searchParams.get("status") ?? "ALL";
        return getMockStore().plans.filter(
            plan => status === "ALL" || plan.status === status,
        );
    }),
    on(
        "get",
        "/summary",
        () =>
            ({
                total: getMockStore().plans.length,
                active: activePlans().length,
                monthlyRecurringRevenue: MONTHLY_REVENUE_STUB,
            }) satisfies PlanCounts,
    ),
    on("get", "/:id", ({ id }) => find(id) ?? notFound()),
    on("post", "", create),
    on("put", "/:id", update),
    on("post", "/:id/archive", setStatus("ARCHIVED")),
    on("post", "/:id/restore", setStatus("ACTIVE")),
];
