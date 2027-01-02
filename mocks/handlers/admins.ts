import { http, HttpResponse } from "msw/http";

import { apiUrl } from "@/lib/api/url";
import { mockCaller, requirePermission } from "@/mocks/caller";
import { MOCK_PLATFORM_ADMINS } from "@/mocks/fixtures/support";
import { mockLatency } from "@/mocks/respond";
import { fits, found, pageOf } from "@/mocks/tenantGroup";

/*
 * The mock `admins` group: only the platform admin table, which fills the
 * agent lists on escalated tickets (spec 0027). Every line fakes a backend rule
 * (`STUB:`).
 */
export const adminsHandlers = [
    http.get(
        apiUrl("/api/v1/admin/sys/admins/directory"),
        async ({ request }) => {
            await mockLatency();
            const auth = mockCaller(request, "PLATFORM");
            if (auth.error) return auth.error;
            // ASSUMED: listing admins needs the access management permission.
            const denied = requirePermission(
                auth.caller,
                "ACCESS_MANAGEMENT.read",
            );
            if (denied) return denied;
            const query = new URL(request.url).searchParams;
            return HttpResponse.json(
                pageOf(
                    query,
                    MOCK_PLATFORM_ADMINS.filter(
                        row =>
                            fits(query, "status", row.status) &&
                            found(query, row.fullName, row.email, row.adminId),
                    ),
                ),
            );
        },
    ),
];
