import { describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { plansApi } from "@/features/plans/api/plansApi";
import { tenantsApi } from "@/features/tenants/api/tenantsApi";
import { setSession } from "@/lib/api/session";
import { mockTenantId } from "@/mocks/fixtures/tenants";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0022 AC-1, AC-6 and AC-7, and the rules the screen relies on

const signIn = async (email: string) =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
const INPUT = {
    name: "Growth Plus",
    visitHoursCap: 5,
    maxCarers: 50,
    maxPatients: 90,
    features: ["EMAR"],
};

describe("the mock plans group", () => {
    it("refuses a tenant admin, and a platform admin without the module", async () => {
        for (const email of [
            "anyone@careconnect.test",
            "viewer@careconnect.test",
        ]) {
            await signIn(email);
            for (const call of [
                () => plansApi.summary(),
                () => plansApi.detail("stub-plan-starter"),
                () => plansApi.create(INPUT),
                () => plansApi.archive("stub-plan-starter"),
            ])
                await expect(call()).rejects.toMatchObject({ status: 403 });
        }
    });

    it("keeps a new plan, which a tenant can then be given", async () => {
        await signIn("platform@careconnect.test");
        const { id, code } = await plansApi.create(INPUT);
        expect(await plansApi.detail(id)).toMatchObject({
            ...INPUT,
            code: "GROWTH_PLUS",
            status: "ACTIVE",
            monthlyFee: null,
        });
        expect(await plansApi.summary()).toMatchObject({ total: 5, active: 4 });

        const { tenant, maxPatients } = await tenantsApi.configure(
            mockTenantId(1003),
            {
                planCode: code!,
                startDate: "2027-01-01",
                renewalDate: "2027-02-01",
            },
        );
        expect(tenant.planName).toBe("Growth Plus");
        expect(maxPatients).toBe(90);
    });

    it("clears a limit that is sent as null", async () => {
        await signIn("platform@careconnect.test");
        await plansApi.update("stub-plan-starter", {
            ...INPUT,
            maxCarers: null,
        });
        expect(await plansApi.detail("stub-plan-starter")).toMatchObject({
            maxCarers: null,
            maxPatients: 90,
        });
    });

    it("never archives the last active plan, and answers 404 for no plan", async () => {
        await signIn("platform@careconnect.test");
        await plansApi.archive("stub-plan-enterprise");
        await plansApi.archive("stub-plan-professional");
        await expect(
            plansApi.archive("stub-plan-starter"),
        ).rejects.toMatchObject({ status: 409 });
        await plansApi.restore("stub-plan-enterprise");
        await expect(
            plansApi.archive("stub-plan-starter"),
        ).resolves.toMatchObject({ status: "ARCHIVED" });
        await expect(plansApi.detail("none")).rejects.toMatchObject({
            status: 404,
        });
    });
});
