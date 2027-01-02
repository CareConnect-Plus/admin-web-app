import { http, HttpResponse } from "msw/http";

import { MAX_DAYS } from "@/features/metrics/lib/range";
import type { MonitoringThresholds } from "@/features/monitoring/types";
import type { Permission } from "@/features/permissions/types";
import { customWindow, lengthOf } from "@/features/reports/lib/period";
import { apiUrl } from "@/lib/api/url";
import { mockCaller, requirePermission } from "@/mocks/caller";
import { mockMetrics } from "@/mocks/fixtures/metrics";
import { MOCK_THRESHOLDS } from "@/mocks/fixtures/monitoring";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `monitoring` group, API group 23: Platform Health (spec 0024) and
 * Operational Metrics (spec 0023) so far. Every line fakes a backend rule
 * (`STUB:`).
 */

type Action =
    Extract<
        Permission,
        `PLATFORM_MONITORING.${string}`
    > extends `PLATFORM_MONITORING.${infer Name}`
        ? Name
        : never;

/** One endpoint, for a platform admin with this Platform Monitoring right. */
function on(
    method: "get" | "put",
    path: string,
    answer: (request: Request) => object | Promise<object>,
    action: Action = "read",
) {
    return http[method](
        apiUrl(`/api/v1/admin/sys${path}`),
        async ({ request }) => {
            await mockLatency();
            const auth = mockCaller(request, "PLATFORM");
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                `PLATFORM_MONITORING.${action}`,
            );
            if (denied) return denied;
            const body = await answer(request);
            return body instanceof Response ? body : HttpResponse.json(body);
        },
    );
}

const LIMITS = Object.keys(MOCK_THRESHOLDS) as (keyof MonitoringThresholds)[];

async function saveThresholds(request: Request) {
    const input = await readJson<MonitoringThresholds>(request);
    if (LIMITS.some(name => typeof input[name] !== "number"))
        return apiError(400, "INVALID_INPUT", "All five limits are required."); // ASSUMED: error code
    const store = getMockStore();
    const thresholds = input as MonitoringThresholds;
    store.health = { ...store.health, configured: true, thresholds };
    return thresholds;
}

/** The report for the days asked for, or a 400. */
function metricsFor(request: Request) {
    const query = new URL(request.url).searchParams;
    const window = customWindow(query.get("from"), query.get("to"));
    if (!window || lengthOf(window) > MAX_DAYS)
        return apiError(400, "INVALID_INPUT", "Choose at most 2 years."); // ASSUMED: error code
    return mockMetrics(window);
}

/** ASSUMED: a CSV. The contract names neither the format nor the columns. */
function exportMetrics(request: Request) {
    const report = metricsFor(request);
    if (report instanceof Response) return report;
    const rows = [
        ["Metric", "Value"],
        ["From", report.from],
        ["To", report.to],
        ["Active patients", report.activePatients?.value],
        ["Active carers", report.activeCarers?.value],
        ["Visits completed", report.visitsCompleted?.value],
        ["New tenants", report.newTenants?.value],
        ["Average visits per tenant", report.averageVisitsPerTenant?.value],
        ["Active users", report.activeUsers?.value],
    ];
    return new HttpResponse(rows.map(row => row.join(",")).join("\r\n"), {
        headers: { "Content-Type": "text/csv" },
    });
}

export const monitoringHandlers = [
    on("get", "/monitoring", () => getMockStore().health),
    on("put", "/monitoring/thresholds", saveThresholds, "configure"),
    on("get", "/metrics", metricsFor),
    on("get", "/metrics/export", exportMetrics),
];
