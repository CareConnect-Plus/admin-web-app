import { http, HttpResponse } from "msw/http";

import {
    SYSTEM_PARAMETER_NAMES,
    type SystemParametersInput,
} from "@/features/settings/types";
import { apiUrl } from "@/lib/api/url";
import { LIMITS } from "@/lib/limits";
import { mockCaller, requirePermission } from "@/mocks/caller";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `platformSettings` group, API group 24: System Parameters (spec
 * 0019). Regulatory settings (spec 0018) has no handler: its screen does not
 * call the API yet. Every line fakes a backend rule (`STUB:`).
 */

const PARAMETERS = apiUrl("/api/v1/admin/sys/settings/parameters");

const invalid = (message: string) => apiError(400, "VALIDATION_ERROR", message); // ASSUMED: error code

/** The 401 or 403 for this caller, or null when they may go on. */
function refusal(request: Request, action: "read" | "write") {
    const auth = mockCaller(request, "PLATFORM");
    return (
        auth.error ??
        requirePermission(auth.caller, `SYSTEM_CONFIGURATION.${action}`)
    );
}

/** Why the API would refuse these values, or null. */
function problemWith(input: Partial<SystemParametersInput>): string | null {
    if (SYSTEM_PARAMETER_NAMES.some(name => !Number.isInteger(input[name])))
        return "Send all ten parameters.";
    const values = input as SystemParametersInput;
    for (const [name, { min, max }] of Object.entries(
        LIMITS.systemParameters,
    )) {
        const value = values[name as keyof typeof LIMITS.systemParameters];
        if (value < min || value > max)
            return `${name} must be between ${min} and ${max}.`;
    }
    const { l1EscalationHours, l2EscalationHours, l3EscalationHours } = values;
    if (
        l1EscalationHours >= l2EscalationHours ||
        l2EscalationHours >= l3EscalationHours
    )
        return "Escalation hours must go up from L1 to L3.";
    return null;
}

export const platformSettingsHandlers = [
    http.get(PARAMETERS, async ({ request }) => {
        await mockLatency();
        return (
            refusal(request, "read") ??
            HttpResponse.json(getMockStore().systemParameters)
        );
    }),
    http.put(PARAMETERS, async ({ request }) => {
        await mockLatency();
        const refused = refusal(request, "write");
        if (refused) return refused;
        const input = await readJson<SystemParametersInput>(request);
        const problem = problemWith(input);
        if (problem) return invalid(problem);
        const store = getMockStore();
        store.systemParameters = {
            ...store.systemParameters,
            values: input as SystemParametersInput,
        };
        return HttpResponse.json(store.systemParameters);
    }),
];
