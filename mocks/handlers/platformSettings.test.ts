import { beforeEach, describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { systemParametersApi } from "@/features/settings/api/systemParametersApi";
import type { SystemParametersInput } from "@/features/settings/types";
import { setSession } from "@/lib/api/session";
import { seedSystemParameters } from "@/mocks/fixtures/systemParameters";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0019 (the mock `platformSettings` group keeps the API's rules)

const input = seedSystemParameters().values as SystemParametersInput;

const signIn = async (email: string) =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
beforeEach(() => signIn("platform@careconnect.test"));

describe("the mock platform settings group", () => {
    it("AC-2: answers a save with the saved values, and keeps them", async () => {
        const saved = await systemParametersApi.save({
            ...input,
            dashboardRefreshMinutes: 5,
        });
        expect(saved).toEqual({
            ...seedSystemParameters(),
            values: { ...input, dashboardRefreshMinutes: 5 },
        });
        expect(await systemParametersApi.get()).toEqual(saved);
    });

    it("AC-1: refuses a tenant admin, for reading and for saving", async () => {
        await signIn("admin@careconnect.test");
        const refused = { status: 403, code: "PERMISSION_DENIED" };
        await expect(systemParametersApi.get()).rejects.toMatchObject(refused);
        await expect(systemParametersApi.save(input)).rejects.toMatchObject(
            refused,
        );
    });

    it("AC-13: lets a reader read, and refuses their save", async () => {
        await signIn("auditor@careconnect.test");
        expect(await systemParametersApi.get()).toEqual(seedSystemParameters());
        await expect(
            systemParametersApi.save({ ...input, tenantInviteDays: 20 }),
        ).rejects.toMatchObject({ status: 403 });
        expect(getMockStore().systemParameters).toEqual(seedSystemParameters());
    });

    it.each<[string, Partial<Record<keyof SystemParametersInput, unknown>>]>([
        ["a missing value", { tenantInviteDays: undefined }],
        ["a null value", { tenantInviteDays: null }],
        ["a part number", { tenantInviteDays: 1.5 }],
        ["a value out of range", { dashboardRefreshMinutes: 61 }],
        ["an L2 that is not longer than L1", { l2EscalationHours: 2 }],
        ["an L3 that is not longer than L2", { l3EscalationHours: 8 }],
    ])("AC-11: refuses %s, and keeps the old values", async (_, change) => {
        await expect(
            systemParametersApi.save({
                ...input,
                ...change,
            } as SystemParametersInput),
        ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
        expect(getMockStore().systemParameters).toEqual(seedSystemParameters());
    });
});
