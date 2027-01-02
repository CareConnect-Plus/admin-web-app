import { MutationObserver, QueryObserver } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { financeKeys } from "@/features/finance/api/financeQueries";
import { pickersKeys } from "@/features/pickers/api/pickersQueries";
import type { StaffInput } from "@/features/staff/types";
import { setSession } from "@/lib/api/session";
import { createTestQueryClient } from "@/lib/test/TestProviders";
import { MOCK_CARERS } from "@/mocks/fixtures/patients";
import { mockStaffId } from "@/mocks/fixtures/staff";
import { server } from "@/mocks/node";
import { createMockToken } from "@/mocks/tokens";

import { staffApi } from "./staffApi";
import { askAgain, showStaff, staffKeys, staffMutations } from "./staffQueries";

// covers: spec 0012 Security model, Key invariants

const [{ id }] = MOCK_CARERS;
const LINK = "https://secret.example.com/invite";

beforeEach(async () => {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", "anyone@careconnect.test"),
        }),
    );
});

describe("the development invitation link", () => {
    const answer = () =>
        HttpResponse.json({
            staff: { staff: { id: "abc", status: "INVITED" } },
            emailSent: true,
            inviteExpiresAt: "2027-01-09T10:00:00Z",
            devInviteLink: LINK,
        });

    it("never reaches the app or the mutation cache after adding", async () => {
        server.use(http.post("*/api/v1/admin/tenant/staff", answer));
        const client = createTestQueryClient();
        const result = await new MutationObserver(
            client,
            staffMutations.create(client),
        ).mutate({} as StaffInput);
        expect(result).toEqual({
            id: "abc",
            emailSent: true,
            inviteExpiresAt: "2027-01-09T10:00:00Z",
        });
        const cached = client
            .getMutationCache()
            .getAll()
            .map(({ state }) => state);
        expect(cached).toHaveLength(1);
        expect(JSON.stringify(cached)).not.toContain(LINK);
    });

    it("is dropped after resending too", async () => {
        server.use(http.post("*/staff/:id/invitation/resend", answer));
        expect(
            JSON.stringify(await staffApi.resendInvitation(mockStaffId(2))),
        ).not.toContain(LINK);
    });

    it("gives no id when the API sends no person back", async () => {
        server.use(
            http.post("*/api/v1/admin/tenant/staff", () =>
                HttpResponse.json({ emailSent: false }),
            ),
        );
        expect(await staffApi.create({} as StaffInput)).toEqual({
            id: null,
            emailSent: false,
            inviteExpiresAt: null,
        });
    });
});

describe("after a save", () => {
    const stale = (
        client: ReturnType<typeof createTestQueryClient>,
        key: readonly unknown[],
    ) => client.getQueryState(key)?.isInvalidated;

    it("asks again for the lists, the dropdowns and the pay bands", () => {
        const client = createTestQueryClient();
        const keys = [
            staffKeys.summary(),
            staffKeys.list({ page: 0, size: 10 }),
            staffKeys.type("t"),
            pickersKeys.options("staff-types"),
            pickersKeys.options("supervisors"),
            pickersKeys.options("carers"),
            financeKeys.section("payBands"),
        ];
        for (const key of keys) client.setQueryData(key, {});
        client.setQueryData(pickersKeys.options("pay-bands"), []);
        askAgain(client);
        for (const key of keys) expect(stale(client, key)).toBe(true);
        expect(stale(client, pickersKeys.options("pay-bands"))).toBe(false);
    });

    it("shows the saved record at once, and an older read cannot replace it", async () => {
        const client = createTestQueryClient();
        const before = await staffApi.detail(id);
        const key = staffKeys.detail(id);
        let release = () => {};
        const held = new Promise<void>(resolve => (release = resolve));
        // A read that began before the save and ends after it.
        const observer = new QueryObserver(client, {
            queryKey: key,
            queryFn: async ({ signal }) => {
                await held;
                signal.throwIfAborted();
                return before;
            },
        });
        const stop = observer.subscribe(() => {});
        const saved = {
            ...before,
            staff: { ...before.staff, fullName: "Just Saved" },
        };
        await showStaff(client, id, saved);
        release();
        await new Promise(resolve => setTimeout(resolve));
        expect(client.getQueryData(key)).toEqual(saved);
        expect(stale(client, key)).toBe(false);
        stop();
    });
});
