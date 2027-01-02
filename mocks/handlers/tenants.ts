import { addMonths, format, parseISO } from "date-fns";
import { http, HttpResponse } from "msw/http";

import type {
    PlatformTenantStatus,
    TenantCounts,
} from "@/features/dashboard/types";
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
import type { Page } from "@/lib/api/types";
import { apiUrl } from "@/lib/api/url";
import { formatDate, toIsoDate } from "@/lib/format";
import { mockCaller, requirePermission, type Caller } from "@/mocks/caller";
import { featuresOf, planOf, type MockTenant } from "@/mocks/fixtures/tenants";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `tenants` group (spec 0029), backed by the mock store. Every line
 * here fakes a backend rule (`STUB:`).
 */

type Answer = (call: {
    request: Request;
    caller: Caller;
    id: string;
}) => Response | object | Promise<Response | object>;

/** One endpoint, for a platform admin who may read or change tenants. */
function on(method: "get" | "post" | "put", path: string, answer: Answer) {
    return http[method](
        apiUrl(`/api/v1/admin/sys/tenants${path}`),
        async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, "PLATFORM");
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                method === "get"
                    ? "TENANT_MANAGEMENT.read"
                    : "TENANT_MANAGEMENT.write",
            );
            if (denied) return denied;
            const body = await answer({
                request,
                caller: auth.caller,
                id: String(params.id),
            });
            return body instanceof Response ? body : HttpResponse.json(body);
        },
    );
}

const find = (id: string) =>
    getMockStore().tenants.find(({ tenant }) => tenant.id === id);

const notFound = () =>
    apiError(404, "TENANT_NOT_FOUND", "This tenant does not exist."); // ASSUMED: error code
const invalid = (message: string) => apiError(400, "VALIDATION_ERROR", message); // ASSUMED: error code

/** 409 when another tenant has the subdomain. ASSUMED: provisioning answers it too. */
function subdomainClash(subdomain: string | undefined, exceptId?: string) {
    const taken = getMockStore().tenants.some(
        ({ tenant }) =>
            subdomain &&
            tenant.id !== exceptId &&
            tenant.subdomain === subdomain,
    );
    return taken
        ? apiError(
              409,
              "SUBDOMAIN_IN_USE",
              "Another organisation uses this subdomain.",
          )
        : null;
}

const toDetail = (record: MockTenant): TenantDetail => ({
    tenant: record.tenant,
    provisionedByName: record.provisionedByName,
    usage: record.usage,
    statusReason: record.statusReason,
    statusDetails: record.statusDetails,
    statusChangedAt: record.statusChangedAt,
});
const toSubscription = (record: MockTenant): Subscription => ({
    tenant: record.tenant,
    ...record.subscription,
});
const toSummary = ({ tenant }: MockTenant): TenantSummary => ({
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug ?? "",
    schemaName: `tenant_${tenant.slug}`,
    subscriptionTier: tenant.planCode ?? "",
    status: tenant.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
    adminEmail: tenant.contactEmail ?? "",
    payoutBankCode: null,
    payoutAccountMasked: null,
    createdAt: tenant.createdAt,
});

function log(
    record: MockTenant,
    caller: Caller,
    event: string,
    description: string | null = null,
) {
    record.subscription.events.unshift({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        event,
        description,
        initiatedBy: caller.fullName,
    });
}

/**
 * One page of `records`, by the query the tenant and renewal lists take.
 * ASSUMED: the search looks at the name and the reference.
 */
export function tenantPage(
    request: Request,
    records: readonly MockTenant[] = getMockStore().tenants,
): Page<MockTenant> {
    const query = new URL(request.url).searchParams;
    const status = query.get("status") ?? "ALL";
    const plan = query.get("plan");
    const search = (query.get("search") ?? "").trim().toLowerCase();
    const rows = records.filter(
        ({ tenant }) =>
            (status === "ALL" || tenant.status === status) &&
            (!plan || tenant.planCode === plan) &&
            [tenant.name, tenant.reference].some(text =>
                text.toLowerCase().includes(search),
            ),
    );
    const page = Math.max(0, Number(query.get("page")) || 0);
    const size = Math.max(1, Number(query.get("size")) || 10);
    return {
        items: rows.slice(page * size, page * size + size),
        page,
        size,
        totalItems: rows.length,
        totalPages: Math.ceil(rows.length / size),
    };
}

const directory: Answer = ({ request }) => {
    const page = tenantPage(request);
    return {
        ...page,
        items: page.items.map(({ tenant }) => tenant),
    } satisfies Page<Tenant>;
};

/** How many tenants have each status now. */
export function tenantCounts(): TenantCounts {
    const { tenants } = getMockStore();
    const count = (status: PlatformTenantStatus) =>
        tenants.filter(({ tenant }) => tenant.status === status).length;
    return {
        total: tenants.length,
        active: count("ACTIVE"),
        inactive: count("INACTIVE"),
        suspended: count("SUSPENDED"),
        deactivated: count("DEACTIVATED"),
    };
}

const provision: Answer = async ({ request, caller }) => {
    const input = await readJson<ProvisionTenantInput>(request);
    const plan = planOf(input.subscriptionTier ?? null, getMockStore().plans);
    if (!input.organizationName || !input.organizationSlug || !input.adminEmail)
        return invalid("Fill in the organisation and its admin.");
    if (!plan) return invalid("Unknown plan.");
    const clash = subdomainClash(input.subdomain);
    if (clash) return clash;

    const { tenants } = getMockStore();
    const now = new Date();
    const renewal = new Date(now);
    renewal.setMonth(renewal.getMonth() + 1);
    const number = Math.max(
        1000,
        ...tenants.map(({ tenant }) => Number(tenant.reference.slice(4))),
    );
    const reference = `Ten-${number + 1}`;
    const created: MockTenant = {
        tenant: {
            id: `stub-${reference}`,
            reference,
            name: input.organizationName,
            slug: input.organizationSlug,
            organizationType: input.organizationType ?? null,
            subdomain: input.subdomain ?? null,
            contactName: input.adminFullName ?? null,
            contactEmail: input.adminEmail,
            contactPhone: input.adminPhone ?? null,
            planCode: plan.code,
            planName: plan.name,
            monthlyFee: plan.monthlyFee,
            // Inactive until the invited admin signs in.
            status: "INACTIVE",
            startDate: toIsoDate(now),
            renewalDate: toIsoDate(renewal),
            daysLeft: 30,
            renewalMethod: "AUTO",
            billingCycle: "MONTHLY",
            paymentStatus: "PENDING",
            subscriptionStatus: "ACTIVE",
            lastPaymentOn: null,
            createdAt: now.toISOString(),
        },
        provisionedByName: caller.fullName,
        usage: {
            activePatients: 0,
            maxPatients: plan.maxPatients,
            activeCarers: 0,
            maxCarers: plan.maxCarers,
            visitsToday: 0,
            visitsYesterday: 0,
        },
        statusReason: null,
        statusDetails: null,
        statusChangedAt: null,
        subscription: {
            visitHoursCap: plan.visitHoursCap,
            maxPatients: plan.maxPatients,
            maxCarers: plan.maxCarers,
            features: featuresOf(plan.code, [], getMockStore().plans),
            gracePeriodDays: 7,
            updatedBy: null,
            updatedAt: null,
            events: [],
        },
    };
    tenants.unshift(created);
    return {
        tenantId: created.tenant.id,
        name: created.tenant.name,
        slug: input.organizationSlug,
        schemaName: `tenant_${input.organizationSlug}`,
        status: "ACTIVE",
        subscriptionTier: plan.code ?? "",
        adminEmail: input.adminEmail,
        adminStatus: "INVITED",
        provisionedAt: created.tenant.createdAt,
        adminInviteId: crypto.randomUUID(),
        adminInviteExpiresAt: null,
        devInviteLink: null,
    } satisfies TenantProvisioned;
};

const update: Answer = async ({ request, id }) => {
    const record = find(id);
    if (!record) return notFound();
    const input = await readJson<TenantInput>(request);
    if (!input.name || !input.contactName || !input.contactEmail)
        return invalid("Fill in the organisation and its contact.");
    const clash = subdomainClash(input.subdomain, id);
    if (clash) return clash;
    record.tenant = { ...record.tenant, ...input };
    return toDetail(record);
};

const configure: Answer = async ({ request, caller, id }) => {
    const record = find(id);
    if (!record) return notFound();
    const input = await readJson<SubscriptionInput>(request);
    const plan = planOf(input.planCode ?? null, getMockStore().plans);
    if (!plan || !input.startDate || !input.renewalDate)
        return invalid("Send the plan, the start date and the renewal date.");
    const maxPatients = input.maxPatients ?? plan.maxPatients;
    const maxCarers = input.maxCarers ?? plan.maxCarers;
    record.tenant = {
        ...record.tenant,
        planCode: plan.code,
        planName: plan.name,
        monthlyFee: plan.monthlyFee,
        startDate: input.startDate,
        renewalDate: input.renewalDate,
        renewalMethod: input.renewalMethod ?? record.tenant.renewalMethod,
        billingCycle: input.billingCycle ?? record.tenant.billingCycle,
    };
    record.usage = { ...record.usage, maxPatients, maxCarers };
    record.subscription = {
        ...record.subscription,
        visitHoursCap: input.visitHoursCap ?? plan.visitHoursCap,
        maxPatients,
        maxCarers,
        features: featuresOf(
            plan.code,
            input.disabledFeatures,
            getMockStore().plans,
        ),
        updatedBy: caller.fullName,
        updatedAt: new Date().toISOString(),
    };
    log(record, caller, "Subscription Configured");
    return toSubscription(record);
};

const extend: Answer = async ({ request, caller, id }) => {
    const record = find(id);
    if (!record) return notFound();
    const { renewalDate, reason } = await readJson<ExtendRenewalInput>(request);
    if (!record.tenant.renewalDate)
        return apiError(
            409,
            "RENEWAL_NOT_SET",
            "Configure the subscription before extending it.",
        );
    if (!renewalDate || !reason) return invalid("Send a date and a reason.");
    record.tenant = { ...record.tenant, renewalDate };
    log(
        record,
        caller,
        "Subscription Extended",
        `Renewal date extended to ${formatDate(renewalDate)}.`,
    );
    return toSubscription(record);
};

/** ASSUMED: with no renewal date, the payment is kept and no date is made up. */
const pay: Answer = async ({ request, caller, id }) => {
    const record = find(id);
    if (!record) return notFound();
    const { paidOn, note } = await readJson<RecordPaymentInput>(request);
    const today = toIsoDate(new Date());
    if (paidOn && paidOn > today) return invalid("Choose today or earlier.");
    const { renewalDate, billingCycle } = record.tenant;
    record.tenant = {
        ...record.tenant,
        lastPaymentOn: paidOn ?? today,
        paymentStatus: "PAID",
        renewalDate:
            renewalDate &&
            format(
                addMonths(
                    parseISO(renewalDate),
                    billingCycle === "ANNUAL" ? 12 : 1,
                ),
                "yyyy-MM-dd",
            ),
    };
    log(record, caller, "Payment Recorded", note ?? null);
    return toSubscription(record);
};

/** Suspends, deactivates or reactivates, and returns the changed record. */
async function setStatus(
    id: string,
    status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED",
    request?: Request,
) {
    const record = find(id);
    if (!record) return null;
    const { reason, details } = request
        ? await readJson<TenantStatusInput>(request)
        : {};
    record.tenant = { ...record.tenant, status, subscriptionStatus: status };
    record.statusReason = reason ?? null;
    record.statusDetails = details ?? null;
    record.statusChangedAt = request ? new Date().toISOString() : null;
    return record;
}

// The fixed paths come before `/:id`, which would also match them.
export const tenantsHandlers = [
    on("get", "/directory", directory),
    on("get", "/summary", tenantCounts),
    on("post", "/provision", provision),
    on("get", "/:id", ({ id }) => {
        const record = find(id);
        return record ? toDetail(record) : notFound();
    }),
    on("put", "/:id", update),
    on("get", "/:id/subscription", ({ id }) => {
        const record = find(id);
        return record ? toSubscription(record) : notFound();
    }),
    on("put", "/:id/subscription", configure),
    on("post", "/:id/renewal/extend", extend),
    on("post", "/:id/renewal/payment", pay),
    on("post", "/:id/suspend", async ({ id, request }) => {
        const record = await setStatus(id, "SUSPENDED", request);
        return record ? toSummary(record) : notFound();
    }),
    on("post", "/:id/activate", async ({ id }) => {
        const record = await setStatus(id, "ACTIVE");
        return record ? toSummary(record) : notFound();
    }),
    on("post", "/:id/deactivate", async ({ id, request }) => {
        const record = await setStatus(id, "DEACTIVATED", request);
        return record ? toDetail(record) : notFound();
    }),
];
