import { http, HttpResponse } from "msw/http";

import type { MonitoringThresholds } from "@/features/monitoring/types";
import type { Permission } from "@/features/permissions/types";
import { apiUrl } from "@/lib/api/url";
import { mockCaller, requirePermission } from "@/mocks/caller";
import { MOCK_THRESHOLDS } from "@/mocks/fixtures/monitoring";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `monitoring` group, API group 23. Only Platform Health (spec 0024) so
 * far. Every line fakes a backend rule (`STUB:`).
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

export const monitoringHandlers = [
    on("get", "/monitoring", () => getMockStore().health),
    on("put", "/monitoring/thresholds", saveThresholds, "configure"),
];
