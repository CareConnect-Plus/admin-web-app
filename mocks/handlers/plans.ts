import { http, HttpResponse } from "msw/http";

import { PLANS_STUB } from "@/features/plans/stubs/plans";
import { apiUrl } from "@/lib/api/url";
import { mockCaller, requirePermission } from "@/mocks/caller";
import { mockLatency } from "@/mocks/respond";

/* The mock `plans` group: only the list, which Tenant Management reads. */

export const plansHandlers = [
    http.get(apiUrl("/api/v1/admin/sys/plans"), async ({ request }) => {
        await mockLatency();
        const auth = mockCaller(request, "PLATFORM");
        if (auth.error) return auth.error;
        const denied = requirePermission(
            auth.caller,
            "SUBSCRIPTION_BILLING.read",
        );
        if (denied) return denied;
        const status = new URL(request.url).searchParams.get("status") ?? "ALL";
        return HttpResponse.json(
            PLANS_STUB.filter(
                plan => status === "ALL" || plan.status === status,
            ),
        );
    }),
];
