import { TENANT_OVERVIEW_STUB } from "@/mocks/fixtures/platformDashboard";
import { PLAN_FEATURES } from "@/features/plans/features";
import { PLANS_STUB } from "@/features/plans/stubs/plans";
import type { Plan } from "@/features/plans/types";
import type {
    Subscription,
    SubscriptionEvent,
    Tenant,
    TenantDetail,
} from "@/features/tenants/types";

/*
 * STUB: the tenants the mock `tenants` group starts with (spec 0029). Values
 * follow the Figma (nodes 4604:117913, 4604:118085, 4604:118207 and
 * 4604:118320), and the rows are the platform dashboard's.
 */

/** One tenant as the store holds it: both detail responses together. */
export type MockTenant = TenantDetail & {
    subscription: Omit<Subscription, "tenant">;
};

const OPERATOR = "John Akinola"; // STUB:

export const planOf = (
    code: string | null,
    plans: readonly Plan[] = PLANS_STUB,
) => plans.find(plan => plan.code === code);

/** ASSUMED: every plan includes these, though the plan cards do not list them. */
const CORE_FEATURES = ["PATIENT_MANAGEMENT", "VISIT_MANAGEMENT", "SUPPORT"];

/** STUB: what the server works out from the plan and what was switched off. */
export function featuresOf(
    planCode: string | null,
    off: readonly string[] = [],
    plans: readonly Plan[] = PLANS_STUB,
) {
    const included = [
        ...CORE_FEATURES,
        ...(planOf(planCode, plans)?.features ?? []),
    ];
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
    "Ten-1004": { organizationType: "NURSING", subdomain: "abuja-nursing", contactName: "Dr. Ibrahim Musa", paymentStatus: "PENDING", subscriptionStatus: "EXPIRING_SOON" },
    "Ten-1003": { organizationType: "DOMICILIARY_CARE", subdomain: "havencare", contactName: "Folake Adeyemi", paymentStatus: "OVERDUE" },
    "Ten-1002": { organizationType: "NURSING", subdomain: "bright-care", contactName: "Dr. Obinna Ejike" },
    "Ten-1001": { organizationType: "SPECIALIST", subdomain: "gracepoint", contactName: "Dayo Ogundimu" },
};

const TYPES = ["DOMICILIARY_CARE", "NURSING", "SPECIALIST"] as const; // STUB:
// prettier-ignore
const CONTACTS = ["Ngozi Eze", "Tunde Bakare", "Zainab Yusuf", "Chinedu Obi", "Bisi Alade"]; // STUB:

// prettier-ignore
const FIGMA_EVENTS: Omit<SubscriptionEvent, "id">[] = [ // STUB:
    { at: "2026-12-28T09:42:00Z", event: "Subscription Renewed", description: "Monthly subscription successfully renewed.", initiatedBy: "System" },
    { at: "2026-12-27T08:00:00Z", event: "Renewal Reminder Sent", description: "1-day renewal reminder sent to primary contact.", initiatedBy: "System" },
    { at: "2026-12-21T08:00:00Z", event: "Renewal Reminder Sent", description: "7-day renewal reminder sent to primary contact.", initiatedBy: "System" },
    { at: "2026-12-14T08:00:00Z", event: "Renewal Reminder Sent", description: "14-day renewal reminder sent to primary contact.", initiatedBy: "System" },
    { at: "2026-12-01T07:30:00Z", event: "Subscription Extended", description: "Renewal date extended to 28 Dec 2026.", initiatedBy: "Operations Admin" },
    { at: "2026-11-27T20:42:00Z", event: "Enabled IoT Integration", description: null, initiatedBy: OPERATOR },
];

/** STUB: one tenant from its dashboard row. */
function record(
    row: (typeof TENANT_OVERVIEW_STUB)[number],
    index: number,
): MockTenant {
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

export const seedTenants = (): MockTenant[] => TENANT_OVERVIEW_STUB.map(record); // STUB:

/** STUB: the id of the tenant "Ten-`n`". */
export const mockTenantId = (n: number) => `stub-Ten-${n}`;
