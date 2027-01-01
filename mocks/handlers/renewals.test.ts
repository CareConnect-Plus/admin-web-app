import { describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { renewalsApi } from "@/features/renewals/api/renewalsApi";
import { tenantsApi } from "@/features/tenants/api/tenantsApi";
import { setSession } from "@/lib/api/session";
import { mockTenantId } from "@/mocks/fixtures/tenants";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0021 AC-1 and the rules the screen relies on

const signIn = async (email: string) =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );

describe("the mock renewals group", () => {
    it("refuses a tenant admin, and a platform admin without the module", async () => {
        for (const email of [
            "anyone@careconnect.test",
            "viewer@careconnect.test",
        ]) {
            await signIn(email);
            await expect(
                renewalsApi.list({ tab: "ALL", page: 0, size: 5 }),
            ).rejects.toMatchObject({ status: 403 });
            await expect(renewalsApi.summary()).rejects.toMatchObject({
                status: 403,
            });
        }
    });

    it("moves a tenant out of Overdue once its payment is recorded", async () => {
        await signIn("platform@careconnect.test");
        const overdue = async () =>
            (
                await renewalsApi.list({ tab: "OVERDUE", page: 0, size: 50 })
            ).items.map(({ id }) => id);

        const id = mockTenantId(1003);
        expect(await overdue()).toContain(id);
        await tenantsApi.recordPayment(id, {});
        expect(await overdue()).not.toContain(id);
    });
});
