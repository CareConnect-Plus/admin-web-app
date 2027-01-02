import { http, HttpResponse } from "msw/http";

import type { AuditFilters } from "@/features/audit/types";
import { MAX_DAYS } from "@/features/metrics/lib/range";
import type { MonitoringThresholds } from "@/features/monitoring/types";
import type { Permission } from "@/features/permissions/types";
import { customWindow, lengthOf } from "@/features/reports/lib/period";
import { apiUrl } from "@/lib/api/url";
import { toCsv } from "@/lib/csv";
import { mockCaller, requirePermission } from "@/mocks/caller";
import { MOCK_AUDIT_LOG } from "@/mocks/fixtures/audit";
import { mockMetrics } from "@/mocks/fixtures/metrics";
import { MOCK_THRESHOLDS } from "@/mocks/fixtures/monitoring";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";
import { fits, found, inRange, notFound, pageOf } from "@/mocks/tenantGroup";

/*
 * The mock `monitoring` group, API group 23: Platform Health (spec 0024),
 * Operational Metrics (spec 0023) and the audit log (spec 0020). Every line fakes a backend rule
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
    answer: (request: Request, id: string) => object | Promise<object>,
    action: Action = "read",
) {
    return http[method](
        apiUrl(`/api/v1/admin/sys${path}`),
        async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, "PLATFORM");
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                `PLATFORM_MONITORING.${action}`,
            );
            if (denied) return denied;
            const body = await answer(request, String(params.id));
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

/** The events that match, newest first. */
function auditRows(query: URLSearchParams) {
    return MOCK_AUDIT_LOG.map(({ event }) => event).filter(
        row =>
            fits(query, "event", row.event) &&
            fits(query, "entity", row.entity) &&
            fits(query, "actorId", row.actorId) &&
            inRange(query, row.at) &&
            // ASSUMED: what the search looks at.
            found(
                query,
                row.reference,
                row.actorName,
                row.entityName,
                row.entityId,
                row.ipAddress,
            ),
    );
}

const unique = (values: (string | null)[]) => [
    ...new Set(values.filter(value => value !== null)),
];

function auditFilters(): AuditFilters {
    const rows = MOCK_AUDIT_LOG.map(({ event }) => event);
    return {
        events: unique(rows.map(row => row.event)),
        entities: unique(rows.map(row => row.entity)),
        actors: unique(rows.map(row => row.actorName)), // ASSUMED: names
    };
}

/** ASSUMED: a CSV. The contract names neither the format nor the columns. */
function exportAudit(request: Request) {
    const rows = auditRows(new URL(request.url).searchParams);
    return new HttpResponse(
        toCsv(
            [
                { header: "Reference", value: row => row.reference },
                { header: "Time", value: row => row.at },
                { header: "Event", value: row => row.event },
                { header: "Actor", value: row => row.actorName },
                { header: "Entity", value: row => row.entityName },
                { header: "IP address", value: row => row.ipAddress },
            ],
            rows,
        ),
        { headers: { "Content-Type": "text/csv" } },
    );
}

export const monitoringHandlers = [
    on("get", "/monitoring", () => getMockStore().health),
    on("put", "/monitoring/thresholds", saveThresholds, "configure"),
    on("get", "/metrics", metricsFor),
    on("get", "/metrics/export", exportMetrics),
    on("get", "/audit-logs", request => {
        const query = new URL(request.url).searchParams;
        return pageOf(query, auditRows(query));
    }),
    // Before `/:id`, so these never read as a record's id.
    on("get", "/audit-logs/filters", auditFilters),
    on("get", "/audit-logs/export", exportAudit),
    on(
        "get",
        "/audit-logs/:id",
        (_request, id) =>
            MOCK_AUDIT_LOG.find(({ event }) => event.id === id) ?? notFound(),
    ),
];
