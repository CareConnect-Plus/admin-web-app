import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import {
    tenantsKeys,
    tenantsMutations,
} from "@/features/tenants/api/tenantsQueries";
import { server } from "@/mocks/node";

// covers: spec 0029 AC-4, AC-17 (what is read again after a lost answer)

describe("tenantsMutations", () => {
    it.each([
        ["reads the list again after a lost answer", 503, true],
        ["keeps the list after a refusal", 409, false],
    ])("%s", async (_, status, refreshed) => {
        server.use(
            http.post("*/sys/tenants/provision", () =>
                HttpResponse.json(
                    { error: "NOPE", message: "No." },
                    { status },
                ),
            ),
        );
        const queryClient = new QueryClient();
        const list = tenantsKeys.list({ page: 0, size: 5 });
        queryClient.setQueryData(list, { items: [] });

        const provisioning = new MutationObserver(
            queryClient,
            tenantsMutations.provision(queryClient),
        );
        await expect(
            provisioning.mutate({
                organizationName: "Hope Care",
                organizationSlug: "hope-care",
                subscriptionTier: "STARTER",
                adminFullName: "Samuel Afolabi",
                adminEmail: "samuel@hopecare.test",
            }),
        ).rejects.toMatchObject({ status });
        expect(queryClient.getQueryState(list)?.isInvalidated).toBe(refreshed);
    });
});
