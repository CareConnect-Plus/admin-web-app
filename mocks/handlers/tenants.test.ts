import { describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { plansApi } from "@/features/plans/api/plansApi";
import { tenantsApi } from "@/features/tenants/api/tenantsApi";
import { setSession } from "@/lib/api/session";
import { mockTenantId } from "@/mocks/fixtures/tenants";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0029 AC-1, AC-2, AC-7, AC-8 and the rules the screens rely on

const signIn = async (email: string) =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
const PAGE = { page: 0, size: 5 };
const ID = mockTenantId(1005);

describe("the mock tenants and plans groups", () => {
    it("refuse a tenant admin, and a platform admin without the module", async () => {
        for (const email of [
            "anyone@careconnect.test",
            "viewer@careconnect.test",
        ]) {
            await signIn(email);
            await expect(tenantsApi.list(PAGE)).rejects.toMatchObject({
                status: 403,
            });
            await expect(plansApi.list()).rejects.toMatchObject({
                status: 403,
            });
        }
    });

    it("filter before they page, and count only the matches", async () => {
        await signIn("platform@careconnect.test");
        const { items, totalItems } = await tenantsApi.list({
            ...PAGE,
            status: "SUSPENDED",
            plan: "STARTER",
        });
        expect(totalItems).toBeGreaterThan(0);
        expect(items).toHaveLength(Math.min(5, totalItems));
        for (const tenant of items)
            expect(tenant).toMatchObject({
                status: "SUSPENDED",
                planCode: "STARTER",
            });
    });

    it("move a tenant through suspend, activate and deactivate", async () => {
        await signIn("platform@careconnect.test");
        const status = async () => (await tenantsApi.detail(ID)).tenant.status;

        await tenantsApi.suspend(ID, { reason: "Policy Violation" });
        expect(await status()).toBe("SUSPENDED");
        await tenantsApi.activate(ID);
        expect(await tenantsApi.detail(ID)).toMatchObject({
            tenant: { status: "ACTIVE" },
            statusReason: null,
        });
        await tenantsApi.deactivate(ID, { type: "Voluntary", reason: "Other" });
        expect(await status()).toBe("DEACTIVATED");
    });

    it("will not extend a renewal that was never set", async () => {
        await signIn("platform@careconnect.test");
        getMockStore().tenants[0].tenant.renewalDate = null;
        await expect(
            tenantsApi.extendRenewal(ID, {
                renewalDate: "2099-01-01",
                reason: "Other",
            }),
        ).rejects.toMatchObject({ status: 409, code: "RENEWAL_NOT_SET" });
    });

    it("move a renewal on by one cycle, and never reactivate", async () => {
        await signIn("platform@careconnect.test");
        const { tenant } = getMockStore().tenants[0];
        Object.assign(tenant, {
            renewalDate: "2027-01-31",
            billingCycle: "MONTHLY",
            status: "SUSPENDED",
        });
        const answer = await tenantsApi.recordPayment(ID, {
            paidOn: "2026-12-30",
        });
        expect(answer.tenant).toMatchObject({
            renewalDate: "2027-02-28",
            lastPaymentOn: "2026-12-30",
            status: "SUSPENDED",
        });
        expect(answer.events[0].event).toBe("Payment Recorded");
    });
});
