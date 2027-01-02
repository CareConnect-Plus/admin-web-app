import { beforeEach, describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { billingApi } from "@/features/billing/api/billingApi";
import { plansApi } from "@/features/plans/api/plansApi";
import { setSession } from "@/lib/api/session";
import { toIsoDate } from "@/lib/format";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0025 (the mock `billingRates` group follows the contract)

const PROFESSIONAL = "stub-plan-professional";
const STARTER = "stub-plan-starter";
const input = {
    monthlyFee: 80000,
    annualFee: 860000,
    overagePerPatient: 0,
    overagePerCarer: 900,
};

const signIn = async (email: string) =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
beforeEach(() => signIn("platform@careconnect.test"));

describe("the mock billing rates group", () => {
    it("applies a rate dated today at once, also to the plan's price", async () => {
        const detail = await billingApi.configure(STARTER, {
            ...input,
            effectiveDate: toIsoDate(new Date()),
        });
        expect(detail.current).toMatchObject({ ...input, status: "ACTIVE" });
        expect(detail.scheduled).toBeNull();
        expect(detail.history.map(rate => rate.status)).toEqual([
            "ACTIVE",
            "SUPERSEDED",
            "SUPERSEDED",
        ]);
        expect(await plansApi.detail(STARTER)).toMatchObject({
            monthlyFee: 80000,
        });
    });

    it("keeps one change waiting at a time, and counts its tenants", async () => {
        const later = { ...input, effectiveDate: "2099-01-01" };
        await expect(
            billingApi.configure(PROFESSIONAL, later),
        ).rejects.toMatchObject({ status: 409, code: "ALREADY_SCHEDULED" });
        expect(await billingApi.summary()).toEqual({
            configuredPlans: 4,
            scheduledChanges: 1,
            affectedTenants: 2,
        });

        const detail = await billingApi.cancelScheduled(PROFESSIONAL);
        expect(detail.scheduled).toBeNull();
        expect(detail.current).toMatchObject({ monthlyFee: 185000 });
        expect(detail.history).toHaveLength(4);
    });

    it("refuses a past date, an unknown plan and the tenant portal", async () => {
        await expect(
            billingApi.configure(STARTER, {
                ...input,
                effectiveDate: "2020-01-01",
            }),
        ).rejects.toMatchObject({ status: 400 });
        await expect(billingApi.detail("nope")).rejects.toMatchObject({
            status: 404,
        });
        await signIn("anyone@careconnect.test");
        await expect(billingApi.summary()).rejects.toMatchObject({
            status: 403,
        });
    });
});
