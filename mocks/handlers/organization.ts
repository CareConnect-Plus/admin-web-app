import { http, HttpResponse } from "msw/http";

import type { Organization } from "@/features/settings/types";
import { apiUrl } from "@/lib/api/url";
import { mockCaller } from "@/mocks/caller";
import { mockLatency } from "@/mocks/respond";

/*
 * The mock `organization` group (spec 0032). Any tenant admin may ask, as the
 * API documents.
 */

/** STUB: the organisation every mocked tenant admin belongs to (`stubMe`). */
export const MOCK_ORGANIZATION: Organization = {
    name: "Bright Care",
    planCode: "ENTERPRISE",
    planName: "Enterprise",
    features: ["PATIENT_MANAGEMENT", "VISIT_MANAGEMENT", "SUPPORT"],
    visitHoursCap: 8,
    maxPatients: 1500,
    maxCarers: 600,
    renewalDate: "2027-11-30",
};

export const organizationHandlers = [
    http.get(
        apiUrl("/api/v1/admin/tenant/organization"),
        async ({ request }) => {
            await mockLatency();
            const auth = mockCaller(request, "TENANT");
            if (auth.error) return auth.error;
            return HttpResponse.json(MOCK_ORGANIZATION);
        },
    ),
];
