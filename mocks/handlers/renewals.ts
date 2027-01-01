import { http, HttpResponse } from "msw/http";

import type { RenewalTab } from "@/features/renewals/api/renewalsApi";
import type {
    RenewalCounts,
    RenewalRow,
    SubscriptionStatus,
} from "@/features/renewals/types";
import type { Page } from "@/lib/api/types";
import { apiUrl } from "@/lib/api/url";
import { mockCaller, requirePermission } from "@/mocks/caller";
import { tenantPage } from "@/mocks/handlers/tenants";
import { mockLatency } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `renewals` group (spec 0021). Rows come from the mock store, so a
 * payment or an extension made in mock mode shows here too. Every line fakes a
 * backend rule (`STUB:`).
 */

/** ASSUMED: which status each tab reads. The contract only names the tabs. */
const IN_TAB: Record<RenewalTab, (row: RenewalRow) => boolean> = {
    ALL: () => true,
    ACTIVE: row => row.subscriptionStatus === "ACTIVE",
    PENDING: row => row.paymentStatus === "PENDING",
    OVERDUE: row => row.paymentStatus === "OVERDUE",
    EXPIRING_SOON: row => row.subscriptionStatus === "EXPIRING_SOON",
};

/** ASSUMED: a tenant with no renewal date comes last. */
const NO_DATE = "9999-12-31";

/** Soonest first. */
function renewalPage(request: Request): Page<RenewalRow> {
    const tab = new URL(request.url).searchParams.get("tab") ?? "ALL";
    const inTab = IN_TAB[tab as RenewalTab] ?? IN_TAB.ALL;
    const records = getMockStore()
        .tenants.filter(({ tenant }) => inTab(tenant))
        .sort((a, b) =>
            (a.tenant.renewalDate ?? NO_DATE).localeCompare(
                b.tenant.renewalDate ?? NO_DATE,
            ),
        );
    const page = tenantPage(request, records);
    return { ...page, items: page.items.map(({ tenant }) => tenant) };
}

/**
 * ASSUMED: each card counts its own statuses, and no card counts a deactivated
 * tenant.
 */
function renewalCounts(): RenewalCounts {
    const count = (...statuses: SubscriptionStatus[]) =>
        getMockStore().tenants.filter(({ tenant }) =>
            statuses.includes(tenant.subscriptionStatus ?? "NOT_SET"),
        ).length;
    return {
        active: count("ACTIVE"),
        expiringSoon: count("EXPIRING_SOON"),
        gracePeriod: count("GRACE_PERIOD"),
        expiredOrSuspended: count("EXPIRED", "SUSPENDED"),
        notSet: count("NOT_SET"),
    };
}

/** One read, for a platform admin who may see subscriptions. */
function on(path: string, answer: (request: Request) => object) {
    return http.get(
        apiUrl(`/api/v1/admin/sys/renewals${path}`),
        async ({ request }) => {
            await mockLatency();
            const auth = mockCaller(request, "PLATFORM");
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                "SUBSCRIPTION_BILLING.read",
            );
            return denied ?? HttpResponse.json(answer(request));
        },
    );
}

export const renewalsHandlers = [
    on("", renewalPage),
    on("/summary", renewalCounts),
];
