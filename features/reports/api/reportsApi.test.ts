import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { reportsApi } from "@/features/reports/api/reportsApi";
import { lastDays } from "@/features/reports/lib/period";
import { CARE_REPORTS, type CareReport } from "@/features/reports/types";
import { apiClient, REQUEST_TIMEOUT_MS } from "@/lib/api/client";
import { setSession } from "@/lib/api/session";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0014 AC-1 (who may ask), AC-4, AC-6, AC-7 (what the ratings
// hold), AC-9 and AC-11 (the five reports and their files)

const signIn = async (email: string) =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
const PAGE = { page: 0, size: 5 };
const MONTH = lastDays(30);
const QUARTER = lastDays(90);
const refused = (call: Promise<unknown>, status: number) =>
    expect(call).rejects.toMatchObject({ status });

beforeEach(() => signIn("anyone@careconnect.test"));
afterEach(() => vi.restoreAllMocks());

describe("who may read the reports (AC-1)", () => {
    it.each([
        ["an admin without Reports", "kyc@careconnect.test"],
        ["the platform team", "platform@careconnect.test"],
    ])("refuses %s every read and file", async (_, email) => {
        await signIn(email);
        await refused(reportsApi.satisfaction(MONTH), 403);
        await refused(reportsApi.carerRatings({ ...MONTH, ...PAGE }), 403);
        await refused(
            reportsApi.ratedVisits({ ...MONTH, ...PAGE, carerId: "any" }),
            403,
        );
        await refused(reportsApi.careSummary("visits", MONTH), 403);
        await refused(
            reportsApi.careRows("visits", { ...MONTH, ...PAGE }),
            403,
        );
        await refused(reportsApi.exportCare("visits", MONTH), 403);
    });

    it("lets a read only admin take a file (AC-11)", async () => {
        await signIn("readonly@careconnect.test");
        const file = await reportsApi.exportCare("visits", MONTH);
        expect(file.size).toBeGreaterThan(0);
    });
});

describe("satisfaction", () => {
    it("lists only carers with low ratings when asked (AC-6)", async () => {
        const all = await reportsApi.carerRatings({ ...QUARTER, ...PAGE });
        const low = await reportsApi.carerRatings({
            ...QUARTER,
            ...PAGE,
            lowOnly: true,
        });
        expect(low.totalItems).toBeGreaterThan(0);
        expect(low.totalItems).toBeLessThan(all.totalItems);
        for (const carer of low.items)
            expect(carer.lowRatedVisits).toBeGreaterThan(0);
    });

    it("lists as many low rated visits as the carer's row counts (AC-7)", async () => {
        const { items } = await reportsApi.carerRatings({
            ...QUARTER,
            ...PAGE,
            lowOnly: true,
        });
        const { carerId, lowRatedVisits } = items[0];
        const visits = await reportsApi.ratedVisits({
            ...QUARTER,
            page: 0,
            size: 100,
            lowOnly: true,
            carerId: carerId!,
        });
        expect(visits.totalItems).toBe(lowRatedVisits);
        for (const { rating } of visits.items)
            expect(rating).toBeLessThanOrEqual(2);
    });

    it("refuses a range that is not real", async () => {
        await refused(
            reportsApi.satisfaction({ from: "2026-02-30", to: "2026-03-01" }),
            400,
        );
    });
});

describe("the five operational reports", () => {
    it.each(CARE_REPORTS)(
        "exports every %s row of the period, not one page (AC-11)",
        async report => {
            const rows = await reportsApi.careRows(report, {
                ...QUARTER,
                page: 0,
                size: 1,
            });
            expect(rows.items).toHaveLength(1);
            expect(rows.absent).toEqual([]);

            const file = await reportsApi.exportCare(report, QUARTER);
            expect((await file.text()).split("\r\n")).toHaveLength(
                1 + rows.totalItems,
            );
        },
    );

    it("gives a file longer to arrive than a page", async () => {
        const get = vi.spyOn(apiClient, "get");
        await reportsApi.careSummary("visits", MONTH);
        expect(get.mock.lastCall?.[1]?.timeout).toBeUndefined();
        await reportsApi.exportCare("visits", MONTH);
        expect(get.mock.lastCall?.[1]?.timeout).toBeGreaterThan(
            REQUEST_TIMEOUT_MS,
        );
    });

    it("says a report the server does not know is not found", async () => {
        await refused(
            reportsApi.careSummary("payroll" as CareReport, MONTH),
            404,
        );
    });
});
