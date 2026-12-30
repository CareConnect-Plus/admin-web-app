import * as React from "react";

import { TENANT_OVERVIEW_STUB } from "@/features/dashboard/stubs/platformDashboard";
import type { TenantCounts } from "@/features/dashboard/types";
import { PLAN_FEATURES } from "@/features/plans/features";
import { PLANS_STUB } from "@/features/plans/stubs/plans";
import { featureLabel } from "@/features/tenants/tenantLabels";
import type {
    ExtendRenewalInput,
    ProvisionTenantInput,
    SubscriptionEvent,
    SubscriptionInput,
    Tenant,
    TenantInput,
    TenantRecord,
    TenantStatusInput,
} from "@/features/tenants/types";
import { formatDate, toIsoDate } from "@/lib/format";

/*
 * STUB: tenants until the `/sys/tenants` endpoints can be used (spec 0029).
 * Shapes follow the wire schemas and values follow the Figma (nodes
 * 4604:117913, 4604:118085, 4604:118207 and 4604:118320). Replace this module
 * with the queries and mutations. Every screen shares one store, so a change on
 * one shows on the others until the page reloads.
 *
 * The rows are the dashboard's, so its links land on the same tenants. To see
 * the empty screen (node 4604:118019), start the store with `[]` at the bottom.
 */

const OPERATOR = "John Akinola"; // STUB:

const planOf = (code: string | null) =>
    PLANS_STUB.find(plan => plan.code === code);

/** ASSUMED: every plan includes these, though the plan cards do not list them. */
const CORE_FEATURES = ["PATIENT_MANAGEMENT", "VISIT_MANAGEMENT", "SUPPORT"];

/** STUB: what the server works out from the plan and what was switched off. */
function featuresOf(planCode: string | null, off: readonly string[] = []) {
    const included = [...CORE_FEATURES, ...(planOf(planCode)?.features ?? [])];
    return PLAN_FEATURES.map(({ key }) => {
        const planIncludes = included.includes(key);
        const tenantEnabled = planIncludes && !off.includes(key);
        return { key, planIncludes, tenantEnabled, available: tenantEnabled };
    });
}

const slugOf = (name: string) =>
    name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

// STUB: the Figma's five organisations.
// prettier-ignore
const FIGMA: Record<string, Partial<Tenant>> = {
    "Ten-1005": { organizationType: "DOMICILIARY_CARE", subdomain: "lagos-homecare", contactName: "Amina Okafor", contactEmail: "amina@lagoshomecare.ng", contactPhone: "+2348012345678", startDate: "2026-02-28", renewalDate: "2027-01-28", lastPaymentOn: "2026-12-28" },
    "Ten-1004": { organizationType: "NURSING", subdomain: "abuja-nursing", contactName: "Dr. Ibrahim Musa" },
    "Ten-1003": { organizationType: "DOMICILIARY_CARE", subdomain: "havencare", contactName: "Folake Adeyemi", paymentStatus: "OVERDUE" },
    "Ten-1002": { organizationType: "NURSING", subdomain: "bright-care", contactName: "Dr. Obinna Ejike" },
    "Ten-1001": { organizationType: "SPECIALIST", subdomain: "gracepoint", contactName: "Dayo Ogundimu" },
};

const TYPES = ["DOMICILIARY_CARE", "NURSING", "SPECIALIST"] as const; // STUB:
// prettier-ignore
const CONTACTS = ["Ngozi Eze", "Tunde Bakare", "Zainab Yusuf", "Chinedu Obi", "Bisi Alade"]; // STUB:

// prettier-ignore
const FIGMA_EVENTS: Omit<SubscriptionEvent, "id">[] = [ // STUB:
    { at: "2026-12-28T09:42:00Z", kind: "RENEWAL", event: "Subscription Renewed", description: "Monthly subscription successfully renewed.", initiatedBy: "System", status: "SUCCESSFUL" },
    { at: "2026-12-27T08:00:00Z", kind: "RENEWAL", event: "Renewal Reminder Sent", description: "1-day renewal reminder sent to primary contact.", initiatedBy: "System", status: "DELIVERED" },
    { at: "2026-12-21T08:00:00Z", kind: "RENEWAL", event: "Renewal Reminder Sent", description: "7-day renewal reminder sent to primary contact.", initiatedBy: "System", status: "DELIVERED" },
    { at: "2026-12-14T08:00:00Z", kind: "RENEWAL", event: "Renewal Reminder Sent", description: "14-day renewal reminder sent to primary contact.", initiatedBy: "System", status: "DELIVERED" },
    { at: "2026-12-01T07:30:00Z", kind: "RENEWAL", event: "Subscription Extended", description: "Renewal date extended to 28 Dec 2026.", initiatedBy: "Operations Admin", status: "SUCCESSFUL" },
    { at: "2026-11-27T20:42:00Z", kind: "CONFIGURATION", event: "Enabled IoT Integration", description: null, initiatedBy: OPERATOR, status: null },
];

/** STUB: one tenant from its dashboard row. */
function record(
    row: (typeof TENANT_OVERVIEW_STUB)[number],
    index: number,
): TenantRecord {
    const figma = FIGMA[row.tenant.reference];
    // Nobody has signed in to these yet, so they have no activity.
    const inactive = !figma && index % 9 === 7;
    const plan = planOf(row.tenant.planCode);
    const slug = slugOf(row.tenant.name);
    const status = inactive ? "INACTIVE" : row.tenant.status;
    const lagos = row.tenant.reference === "Ten-1005";
    const tenant: Tenant = {
        ...row.tenant,
        slug,
        organizationType: TYPES[index % 3],
        subdomain: slug,
        contactName: CONTACTS[index % 5],
        contactEmail: `contact@${slug}.test`,
        contactPhone: `+23480300000${String(index).padStart(2, "0")}`,
        monthlyFee: plan?.monthlyFee ?? null,
        startDate: "2026-02-19",
        renewalMethod: index % 4 === 3 ? "MANUAL" : "AUTO",
        paymentStatus: "PAID",
        subscriptionStatus:
            status === "SUSPENDED" || status === "DEACTIVATED"
                ? status
                : "ACTIVE",
        lastPaymentOn: "2026-12-01",
        createdAt: "2026-11-27T20:42:00Z",
        ...figma,
        status,
    };
    // The Figma's Enterprise tenant has limits of its own.
    const maxPatients = lagos ? 1500 : (plan?.maxPatients ?? null);
    const maxCarers = lagos ? 600 : (plan?.maxCarers ?? null);
    const usage = lagos
        ? { activePatients: 1240, activeCarers: 480, visitsToday: 1120 }
        : {
              activePatients: inactive ? 0 : row.patients,
              activeCarers: inactive ? 0 : row.carers,
              visitsToday: inactive ? 0 : row.visitsToday,
          };
    const suspended = status === "SUSPENDED";
    const deactivated = status === "DEACTIVATED";

    return {
        tenant,
        provisionedByName: OPERATOR,
        usage: {
            ...usage,
            maxPatients,
            maxCarers,
            visitsYesterday: lagos ? 1075 : Math.round(usage.visitsToday * 1.1),
        },
        statusReason: suspended
            ? "Outstanding Subscription Payment"
            : deactivated
              ? "Voluntary Closure by Organization"
              : null,
        statusDetails: null,
        statusChangedAt:
            suspended || deactivated ? "2026-12-10T10:15:00Z" : null,
        subscription: {
            visitHoursCap: plan?.visitHoursCap ?? null,
            maxPatients,
            maxCarers,
            features: featuresOf(tenant.planCode),
            gracePeriodDays: 7,
            updatedBy: OPERATOR,
            updatedAt: "2026-11-27T20:42:00Z",
            events: lagos
                ? FIGMA_EVENTS.map((event, n) => ({ ...event, id: `ev-${n}` }))
                : [],
        },
    };
}

export const TENANTS_STUB: readonly TenantRecord[] =
    TENANT_OVERVIEW_STUB.map(record); // STUB:

// STUB: the Figma's figures. They count more tenants than the rows here, so
// they move by what changes in the store.
const FIGMA_COUNTS: TenantCounts = {
    total: 128,
    active: 96,
    inactive: 20,
    suspended: 12,
    deactivated: 0,
};

function countRows(rows: readonly TenantRecord[]): TenantCounts {
    const count = (status: Tenant["status"]) =>
        rows.filter(row => row.tenant.status === status).length;
    return {
        total: rows.length,
        active: count("ACTIVE"),
        inactive: count("INACTIVE"),
        suspended: count("SUSPENDED"),
        deactivated: count("DEACTIVATED"),
    };
}

/** STUB: becomes `GET /sys/tenants/summary`. */
export function tenantCountsStub(rows: readonly TenantRecord[]): TenantCounts {
    const now = countRows(rows);
    if (rows.length === 0) return now;
    const before = countRows(TENANTS_STUB);
    const figure = (key: keyof TenantCounts) =>
        Math.max(0, FIGMA_COUNTS[key] + now[key] - before[key]);
    return {
        total: figure("total"),
        active: figure("active"),
        inactive: figure("inactive"),
        suspended: figure("suspended"),
        deactivated: figure("deactivated"),
    };
}

let store: readonly TenantRecord[] = TENANTS_STUB; // STUB: or []
const listeners = new Set<() => void>(); // STUB:

/** STUB: replaces every tenant. Tests use it to start clean. */
export function setTenantsStub(next: readonly TenantRecord[]) {
    store = next;
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};

/** STUB: every tenant now. The hook and the tests read it. */
export const readTenantsStub = () => store;

/** STUB: becomes the directory query, and the detail queries for one tenant. */
export function useTenantsStub() {
    return React.useSyncExternalStore(
        subscribe,
        readTenantsStub,
        readTenantsStub,
    );
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** STUB: changes one tenant after a short wait. */
async function change(
    id: string,
    update: (record: TenantRecord, now: string) => TenantRecord,
) {
    await wait(500);
    const now = new Date().toISOString();
    setTenantsStub(
        store.map(record =>
            record.tenant.id === id ? update(record, now) : record,
        ),
    );
}

/** STUB: puts new entries at the top of the subscription history. */
function log(
    record: TenantRecord,
    entries: Omit<SubscriptionEvent, "id" | "at" | "initiatedBy">[],
    by: string,
    now: string,
) {
    const { events } = record.subscription;
    return [
        ...entries.map((entry, index) => ({
            ...entry,
            id: `${record.tenant.id}-${events.length + entries.length - index}`,
            at: now,
            initiatedBy: by,
        })),
        ...events,
    ];
}

/** STUB: the server answers 409 SUBDOMAIN_IN_USE for this. */
const isTaken = (subdomain: string | undefined, exceptId?: string) =>
    store.some(
        ({ tenant }) =>
            tenant.id !== exceptId && tenant.subdomain === subdomain,
    );

export type SaveTenantResult = "saved" | "subdomain-in-use";

/** STUB: becomes `POST /sys/tenants/provision`. */
export async function provisionTenantStub(
    input: ProvisionTenantInput,
    by: string,
): Promise<SaveTenantResult> {
    await wait(500);
    if (isTaken(input.subdomain)) return "subdomain-in-use";
    const now = new Date();
    const plan = planOf(input.subscriptionTier);
    const number = Math.max(
        1000,
        ...store.map(({ tenant }) => Number(tenant.reference.slice(4))),
    );
    const renewal = new Date(now);
    renewal.setMonth(renewal.getMonth() + 1);
    const reference = `Ten-${number + 1}`;

    const created: TenantRecord = {
        tenant: {
            id: `stub-${reference}`,
            reference,
            name: input.organizationName,
            slug: input.organizationSlug,
            organizationType: input.organizationType ?? null,
            subdomain: input.subdomain ?? null,
            contactName: input.adminFullName,
            contactEmail: input.adminEmail,
            contactPhone: input.adminPhone ?? null,
            planCode: input.subscriptionTier,
            planName: plan?.name ?? input.subscriptionTier,
            monthlyFee: plan?.monthlyFee ?? null,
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
        provisionedByName: by,
        usage: {
            activePatients: 0,
            maxPatients: plan?.maxPatients ?? null,
            activeCarers: 0,
            maxCarers: plan?.maxCarers ?? null,
            visitsToday: 0,
            visitsYesterday: 0,
        },
        statusReason: null,
        statusDetails: null,
        statusChangedAt: null,
        subscription: {
            visitHoursCap: plan?.visitHoursCap ?? null,
            maxPatients: plan?.maxPatients ?? null,
            maxCarers: plan?.maxCarers ?? null,
            features: featuresOf(input.subscriptionTier),
            gracePeriodDays: 7,
            updatedBy: null,
            updatedAt: null,
            events: [],
        },
    };
    setTenantsStub([created, ...store]);
    return "saved";
}

/** STUB: becomes `PUT /sys/tenants/{id}`. */
export async function updateTenantStub(
    id: string,
    input: TenantInput,
): Promise<SaveTenantResult> {
    if (isTaken(input.subdomain, id)) {
        await wait(500);
        return "subdomain-in-use";
    }
    await change(id, record => ({
        ...record,
        tenant: { ...record.tenant, ...input },
    }));
    return "saved";
}

/** STUB: becomes `PUT /sys/tenants/{id}/subscription`. */
export function saveSubscriptionStub(
    id: string,
    input: SubscriptionInput,
    by: string,
) {
    return change(id, (record, now) => {
        const { tenant, subscription, usage } = record;
        const plan = planOf(input.planCode);
        const features = featuresOf(input.planCode, input.disabledFeatures);
        const visitHoursCap =
            input.visitHoursCap ?? plan?.visitHoursCap ?? null;
        const maxPatients = input.maxPatients ?? plan?.maxPatients ?? null;
        const maxCarers = input.maxCarers ?? plan?.maxCarers ?? null;

        const changed = [
            ...features.flatMap(feature => {
                const was = subscription.features.find(
                    f => f.key === feature.key,
                )?.tenantEnabled;
                if (was === feature.tenantEnabled) return [];
                return `${feature.tenantEnabled ? "Enabled" : "Disabled"} ${featureLabel(feature.key)}`;
            }),
            ...(visitHoursCap !== subscription.visitHoursCap ||
            maxPatients !== subscription.maxPatients
                ? ["Updated subscription limits"]
                : []),
            ...(input.startDate !== tenant.startDate ||
            input.renewalDate !== tenant.renewalDate
                ? ["Updated subscription dates"]
                : []),
        ];

        return {
            ...record,
            tenant: {
                ...tenant,
                startDate: input.startDate,
                renewalDate: input.renewalDate,
            },
            usage: { ...usage, maxPatients, maxCarers },
            subscription: {
                ...subscription,
                visitHoursCap,
                maxPatients,
                maxCarers,
                features,
                updatedBy: by,
                updatedAt: now,
                events: log(
                    record,
                    changed.map(event => ({
                        kind: "CONFIGURATION",
                        event,
                        description: null,
                        status: null,
                    })),
                    by,
                    now,
                ),
            },
        };
    });
}

/** STUB: becomes `POST /sys/tenants/{id}/renewal/extend`. */
export function extendRenewalStub(
    id: string,
    { renewalDate }: ExtendRenewalInput,
    by: string,
) {
    return change(id, (record, now) => ({
        ...record,
        tenant: { ...record.tenant, renewalDate },
        subscription: {
            ...record.subscription,
            events: log(
                record,
                [
                    {
                        kind: "RENEWAL",
                        event: "Subscription Extended",
                        description: `Renewal date extended to ${formatDate(renewalDate)}.`,
                        status: "SUCCESSFUL",
                    },
                ],
                by,
                now,
            ),
        },
    }));
}

/** STUB: becomes the suspend and deactivate endpoints. */
export function endAccessStub(
    id: string,
    status: "SUSPENDED" | "DEACTIVATED",
    { reason, details }: TenantStatusInput,
) {
    return change(id, (record, now) => ({
        ...record,
        tenant: { ...record.tenant, status, subscriptionStatus: status },
        statusReason: reason ?? null,
        statusDetails: details ?? null,
        statusChangedAt: now,
    }));
}

/** STUB: becomes `POST /sys/tenants/{tenantId}/activate`. */
export function reactivateTenantStub(id: string) {
    return change(id, record => ({
        ...record,
        tenant: {
            ...record.tenant,
            status: "ACTIVE",
            subscriptionStatus: "ACTIVE",
        },
        statusReason: null,
        statusDetails: null,
        statusChangedAt: null,
    }));
}
