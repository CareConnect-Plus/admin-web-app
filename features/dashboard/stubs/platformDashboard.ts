import type {
    PlatformDashboard,
    PlatformTenant,
    TenantOverviewRow,
} from "@/features/dashboard/types";

/*
 * STUB: the Super Admin dashboard until `GET /sys/dashboard` and
 * `GET /sys/dashboard/tenants` can be used. Shapes follow the wire schemas and
 * figures follow the Figma (node 4604:119033). Replace this module with the
 * two queries.
 *
 * To see the empty dashboard (node 4604:118917), point the two STUB exports at
 * the bottom at their EMPTY versions.
 */

type StubTenant = Pick<
    PlatformTenant,
    "reference" | "name" | "status" | "planName" | "renewalDate"
> &
    Partial<PlatformTenant>;

const MONTHLY_FEES: Record<string, number> = {
    Starter: 150_000, // STUB:
    Professional: 185_000, // STUB:
    Enterprise: 750_000, // STUB:
};

/** STUB: fills in the wire fields the dashboard does not show. */
function tenant(fields: StubTenant): PlatformTenant {
    return {
        id: `stub-${fields.reference}`,
        slug: null,
        organizationType: null,
        subdomain: null,
        contactName: null,
        contactEmail: null,
        contactPhone: null,
        planCode: fields.planName?.toUpperCase() ?? null,
        monthlyFee: MONTHLY_FEES[fields.planName ?? ""] ?? null,
        startDate: null,
        daysLeft: null,
        renewalMethod: null,
        billingCycle: "MONTHLY",
        paymentStatus: null,
        subscriptionStatus: null,
        lastPaymentOn: null,
        createdAt: "2026-01-05T09:00:00Z",
        ...fields,
    };
}

const minutesAgo = (minutes: number) =>
    new Date(Date.now() - minutes * 60_000).toISOString();

const FILLED_DASHBOARD: PlatformDashboard = {
    tenants: {
        total: 128, // STUB:
        active: 96, // STUB:
        inactive: 20, // STUB:
        suspended: 12, // STUB:
        deactivated: 0, // STUB:
    },
    patientsWithoutVisitToday: 4, // STUB:
    activePatients: 1799, // STUB:
    carersOnShift: 24, // STUB:
    carersOffShift: 14, // STUB:
    onShiftPercent: 63.2, // STUB:
    expiringSoon: [
        // STUB:
        tenant({
            reference: "Ten-1003",
            name: "HavenCare Services",
            status: "SUSPENDED",
            planName: "Starter",
            renewalDate: "2026-12-22",
            daysLeft: 2,
        }),
        tenant({
            reference: "Ten-1005",
            name: "Lagos HomeCare Specialists",
            status: "ACTIVE",
            planName: "Enterprise",
            renewalDate: "2026-12-24",
            daysLeft: 4,
        }),
        // The Figma repeats HavenCare's details here, so these are corrected.
        tenant({
            reference: "Ten-1004",
            name: "Abuja Nursing Group",
            status: "ACTIVE",
            planName: "Professional",
            renewalDate: "2026-12-30",
            daysLeft: 10,
        }),
    ],
    refreshMinutes: 5, // STUB:
    asOf: null, // STUB:
};

const FIGMA_ROWS: TenantOverviewRow[] = [
    // STUB:
    {
        tenant: tenant({
            reference: "Ten-1005",
            name: "Lagos HomeCare Specialists",
            status: "ACTIVE",
            planName: "Enterprise",
            renewalDate: "2026-12-05",
        }),
        patients: 1200,
        carers: 400,
        visitsToday: 960,
        lastActivityAt: minutesAgo(2),
    },
    {
        tenant: tenant({
            reference: "Ten-1004",
            name: "Abuja Nursing Group",
            status: "ACTIVE",
            planName: "Professional",
            renewalDate: "2027-01-15",
        }),
        patients: 184,
        carers: 72,
        visitsToday: 82,
        lastActivityAt: minutesAgo(12),
    },
    {
        tenant: tenant({
            reference: "Ten-1003",
            name: "HavenCare Services",
            status: "SUSPENDED",
            planName: "Starter",
            renewalDate: "2027-01-19",
        }),
        patients: 0,
        carers: 0,
        visitsToday: 0,
        lastActivityAt: minutesAgo(60),
    },
    {
        tenant: tenant({
            reference: "Ten-1002",
            name: "Bright Care",
            status: "DEACTIVATED",
            planName: "Enterprise",
            renewalDate: "2027-12-25",
        }),
        patients: 95,
        carers: 38,
        visitsToday: 0,
        lastActivityAt: minutesAgo(3 * 60),
    },
    {
        tenant: tenant({
            reference: "Ten-1001",
            name: "Grace Specialist Care",
            status: "ACTIVE",
            planName: "Professional",
            renewalDate: "2027-01-12",
        }),
        patients: 320,
        carers: 110,
        visitsToday: 82,
        lastActivityAt: minutesAgo(5 * 60),
    },
];

const PLACES = ["Ibadan", "Enugu", "Kano", "Benin", "Jos"]; // STUB:
const KINDS = ["Home Care", "Nursing", "Elder Care"]; // STUB:
const PLANS = ["Starter", "Professional", "Enterprise"]; // STUB:

/** STUB: more rows after the Figma's five, so paging reads "Page 1 of 10". */
const MORE_ROWS: TenantOverviewRow[] = Array.from({ length: 45 }, (_, n) => {
    const status = n % 9 === 4 ? "SUSPENDED" : "ACTIVE";
    const active = status === "ACTIVE";
    const branch = Math.floor(n / 15) + 1;
    return {
        tenant: tenant({
            reference: `Ten-${1000 - n}`,
            name: `${PLACES[n % 5]} ${KINDS[n % 3]}${branch > 1 ? ` ${branch}` : ""}`,
            status,
            planName: PLANS[n % 3],
            renewalDate: `2027-0${(n % 6) + 2}-${String((n % 28) + 1).padStart(2, "0")}`,
        }),
        patients: active ? 40 + n * 7 : 0,
        carers: active ? 12 + n * 2 : 0,
        visitsToday: active ? 18 + n * 3 : 0,
        lastActivityAt: minutesAgo((6 + n) * 60),
    };
});

export const EMPTY_PLATFORM_DASHBOARD: PlatformDashboard = {
    tenants: {
        total: 0, // STUB:
        active: 0, // STUB:
        inactive: 0, // STUB:
        suspended: 0, // STUB:
        deactivated: 0, // STUB:
    },
    patientsWithoutVisitToday: 0, // STUB:
    activePatients: 0, // STUB:
    carersOnShift: 0, // STUB:
    carersOffShift: 0, // STUB:
    onShiftPercent: null, // STUB:
    expiringSoon: [], // STUB:
    refreshMinutes: 5, // STUB:
    asOf: null, // STUB:
};

export const EMPTY_TENANT_OVERVIEW: TenantOverviewRow[] = []; // STUB:

export const PLATFORM_DASHBOARD_STUB = FILLED_DASHBOARD; // STUB: or EMPTY_PLATFORM_DASHBOARD
export const TENANT_OVERVIEW_STUB = [...FIGMA_ROWS, ...MORE_ROWS]; // STUB: or EMPTY_TENANT_OVERVIEW
