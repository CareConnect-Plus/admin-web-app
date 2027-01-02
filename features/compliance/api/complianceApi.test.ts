import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { complianceApi } from "@/features/compliance/api/complianceApi";
import type { ReportInput } from "@/features/compliance/types";
import { authApi } from "@/features/auth/api/authApi";
import { apiClient, REQUEST_TIMEOUT_MS } from "@/lib/api/client";
import { setSession } from "@/lib/api/session";
import { mockConsentId, mockReportId } from "@/mocks/fixtures/compliance";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0013 AC-1, AC-8, AC-10, AC-12 and AC-14 (who may ask, what an
// export holds), and the longer wait for a file

const signIn = async (email: string) =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
const PAGE = { page: 0, size: 10 };
const INPUT: ReportInput = {
    scopes: ["CONSENT_EVENTS"],
    format: "CSV",
    from: "2024-02-29",
    to: "2026-02-28",
};
const refused = (call: Promise<unknown>, status: number) =>
    expect(call).rejects.toMatchObject({ status });

beforeEach(() => signIn("anyone@careconnect.test"));

describe("who may use the compliance endpoints", () => {
    it.each([
        ["an admin without Compliance (AC-1)", "clinical@careconnect.test"],
        ["the platform team (AC-1)", "platform@careconnect.test"],
    ])("refuses %s every read and file", async (_, email) => {
        await signIn(email);
        await refused(complianceApi.consents(PAGE), 403);
        await refused(complianceApi.consentSummary(), 403);
        await refused(complianceApi.consent(mockConsentId(1290)), 403);
        await refused(complianceApi.exportConsents({}), 403);
        await refused(complianceApi.reports(PAGE), 403);
        await refused(complianceApi.downloadReport(mockReportId(1)), 403);
    });

    it("lets a reader take files but never generate (AC-12, AC-14)", async () => {
        await signIn("readonly@careconnect.test");
        const file = await complianceApi.downloadReport(mockReportId(2));
        expect(file.type).toContain("pdf");
        await refused(complianceApi.generateReport(INPUT), 403);
        expect(getMockStore().compliance.reports).toHaveLength(2);
    });
});

describe("files", () => {
    it("exports every matching event, not one page of them (AC-8)", async () => {
        const all = await complianceApi.exportConsents({});
        expect((await all.text()).split("\r\n")).toHaveLength(1 + 11);
        const some = await complianceApi.exportConsents({
            event: "WITHDRAWN",
            search: "musa",
        });
        expect((await some.text()).split("\r\n")).toHaveLength(1 + 1);
    });

    it("refuses a period a day over 2 years (AC-10)", async () => {
        await refused(
            complianceApi.generateReport({ ...INPUT, to: "2026-03-01" }),
            400,
        );
        const made = await complianceApi.generateReport(INPUT);
        expect(made).toMatchObject({ periodEnd: "2026-02-28", format: "CSV" });
    });
});

describe("how long a call waits", () => {
    const waits: (number | undefined)[] = [];
    let watcher: number;
    beforeEach(() => {
        waits.length = 0;
        watcher = apiClient.interceptors.request.use(config => {
            waits.push(config.timeout);
            return config;
        });
    });
    afterEach(() => apiClient.interceptors.request.eject(watcher));

    it("gives a file 2 minutes, and everything else the usual time", async () => {
        await complianceApi.generateReport(INPUT);
        await complianceApi.downloadReport(mockReportId(1));
        await complianceApi.exportConsents({});
        expect(waits).toEqual([120_000, 120_000, 120_000]);
        await complianceApi.reports(PAGE);
        expect(waits.at(-1)).toBe(REQUEST_TIMEOUT_MS);
    });
});
