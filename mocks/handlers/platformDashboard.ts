import { http, HttpResponse } from "msw/http";

import type {
    PlatformDashboard,
    TenantOverviewRow,
} from "@/features/dashboard/types";
import type { Page } from "@/lib/api/types";
import { apiUrl } from "@/lib/api/url";
import { mockCaller } from "@/mocks/caller";
import {
    PLATFORM_DASHBOARD_STUB,
    TENANT_OVERVIEW_STUB,
} from "@/mocks/fixtures/platformDashboard";
import { mockLatency } from "@/mocks/respond";
import { tenantCounts, tenantPage } from "@/mocks/handlers/tenants";

/*
 * The mock `platformDashboard` group. Tenants come from the mock store, so a
 * tenant suspended in mock mode is suspended here too.
 *
 * ASSUMED: every platform admin may read it. No platform module covers the
 * dashboard, and the contract names no permission.
 */

const DASHBOARD = "/api/v1/admin/sys/dashboard";

/** STUB: the store keeps no activity time, so it comes from the fixture. */
const lastActivityOf = (id: string) =>
    TENANT_OVERVIEW_STUB.find(row => row.tenant.id === id)?.lastActivityAt ??
    null;

export const platformDashboardHandlers = [
    http.get(apiUrl(DASHBOARD), async ({ request }) => {
        await mockLatency();
        const auth = mockCaller(request, "PLATFORM");
        if (auth.error) return auth.error;
        return HttpResponse.json({
            ...PLATFORM_DASHBOARD_STUB,
            tenants: tenantCounts(),
        } satisfies PlatformDashboard);
    }),

    http.get(apiUrl(`${DASHBOARD}/tenants`), async ({ request }) => {
        await mockLatency();
        const auth = mockCaller(request, "PLATFORM");
        if (auth.error) return auth.error;
        const page = tenantPage(request);
        return HttpResponse.json({
            ...page,
            items: page.items.map(({ tenant, usage }) => ({
                tenant,
                patients: usage.activePatients,
                carers: usage.activeCarers,
                visitsToday: usage.visitsToday,
                lastActivityAt: lastActivityOf(tenant.id),
            })),
        } satisfies Page<TenantOverviewRow>);
    }),
];
