import { describe, expect, it } from "vitest";

import {
    anyGroupMocked,
    DEFAULT_MOCK_LATENCY_MS,
    isGroupMocked,
    loadConfig,
    mockGroupsMessage,
    type ApiConfig,
    type ApiEnv,
} from "@/lib/api/config";
import { API_GROUP_NAMES } from "@/lib/api/groups";

// covers: spec 0006 AC-16 (configuration problems, latency default)

const BASE = "https://api.example.test/admin-service";

function load(env: ApiEnv) {
    return loadConfig({ NEXT_PUBLIC_API_BASE_URL: BASE, ...env });
}

function problemsOf(env: ApiEnv): string[] {
    const result = loadConfig(env);
    return result.ok ? [] : result.problems;
}

describe("loadConfig", () => {
    it("mocks every group in development when nothing names a real group", () => {
        const result = load({});

        expect(result).toEqual({
            ok: true,
            config: {
                baseUrl: BASE,
                realGroups: [],
                mockLatencyMs: DEFAULT_MOCK_LATENCY_MS,
                appEnv: "development",
            },
        });
    });

    it("defaults the mock latency to 300 ms", () => {
        expect(DEFAULT_MOCK_LATENCY_MS).toBe(300);
    });

    it("strips trailing slashes and spaces from the base URL", () => {
        const result = load({ NEXT_PUBLIC_API_BASE_URL: ` ${BASE}/// ` });

        expect(result.ok && result.config.baseUrl).toBe(BASE);
    });

    it("reports a missing base URL", () => {
        expect(problemsOf({})).toEqual([
            "NEXT_PUBLIC_API_BASE_URL is not set.",
        ]);
    });

    it("reports a base URL that is only spaces as missing", () => {
        expect(problemsOf({ NEXT_PUBLIC_API_BASE_URL: "   " })).toEqual([
            "NEXT_PUBLIC_API_BASE_URL is not set.",
        ]);
    });

    it("reports an unknown app env", () => {
        const result = load({ NEXT_PUBLIC_APP_ENV: "qa" });

        expect(result.ok).toBe(false);
        expect(!result.ok && result.problems.join(" ")).toContain(
            'NEXT_PUBLIC_APP_ENV is "qa"',
        );
    });

    it("reports unknown group names and lists the known ones", () => {
        const result = load({ NEXT_PUBLIC_API_REAL: "auth,billing" });

        expect(!result.ok && result.problems).toEqual([
            `NEXT_PUBLIC_API_REAL names unknown groups: billing. Known groups: ${API_GROUP_NAMES.join(", ")}.`,
        ]);
    });

    it("reports a real group while auth is still mocked (mixed mode)", () => {
        const result = load({ NEXT_PUBLIC_API_REAL: "roles" });

        expect(!result.ok && result.problems.join(" ")).toContain(
            "makes roles real while auth is mocked",
        );
    });

    it("accepts auth with other real groups, ignoring spaces and empty names", () => {
        const result = load({ NEXT_PUBLIC_API_REAL: " auth , , roles " });

        expect(result.ok && result.config.realGroups).toEqual([
            "auth",
            "roles",
        ]);
    });

    it('makes every group real with "all"', () => {
        const result = load({ NEXT_PUBLIC_API_REAL: "all" });

        expect(result.ok && result.config.realGroups).toEqual(API_GROUP_NAMES);
    });

    it("refuses production unless every group is real", () => {
        const result = load({
            NEXT_PUBLIC_APP_ENV: "production",
            NEXT_PUBLIC_API_REAL: "auth,roles",
        });

        expect(!result.ok && result.problems.join(" ")).toContain(
            "NEXT_PUBLIC_APP_ENV is production",
        );
    });

    it('accepts production with "all"', () => {
        const result = load({
            NEXT_PUBLIC_APP_ENV: "production",
            NEXT_PUBLIC_API_REAL: "all",
        });

        expect(result.ok && result.config.appEnv).toBe("production");
    });

    it("collects every problem at once instead of stopping at the first", () => {
        const problems = problemsOf({
            NEXT_PUBLIC_APP_ENV: "production",
            NEXT_PUBLIC_API_REAL: "roles",
        });

        expect(problems).toHaveLength(3);
    });

    it.each([
        ["0", 0],
        ["1500", 1500],
        ["", DEFAULT_MOCK_LATENCY_MS],
        ["fast", DEFAULT_MOCK_LATENCY_MS],
        ["-5", DEFAULT_MOCK_LATENCY_MS],
    ])("reads mock latency %j as %i ms", (raw, expected) => {
        const result = load({ NEXT_PUBLIC_MOCK_LATENCY_MS: raw });

        expect(result.ok && result.config.mockLatencyMs).toBe(expected);
    });

    it("never throws, whatever the input", () => {
        expect(() =>
            loadConfig({
                NEXT_PUBLIC_API_BASE_URL: undefined,
                NEXT_PUBLIC_API_REAL: ",,,",
                NEXT_PUBLIC_APP_ENV: "???",
                NEXT_PUBLIC_MOCK_LATENCY_MS: "NaN",
            }),
        ).not.toThrow();
    });
});

describe("isGroupMocked and anyGroupMocked", () => {
    const config = (realGroups: ApiConfig["realGroups"]): ApiConfig => ({
        baseUrl: BASE,
        realGroups,
        mockLatencyMs: 0,
        appEnv: "development",
    });

    it("treats a group as mocked unless it is real", () => {
        expect(isGroupMocked("roles", config(["auth"]))).toBe(true);
        expect(isGroupMocked("auth", config(["auth"]))).toBe(false);
    });

    it("says some group is mocked until every group is real", () => {
        expect(anyGroupMocked(config(["auth"]))).toBe(true);
        expect(anyGroupMocked(config([...API_GROUP_NAMES]))).toBe(false);
    });

    it("runs the test suite with every group mocked", () => {
        expect(anyGroupMocked()).toBe(true);
        expect(API_GROUP_NAMES.every(group => isGroupMocked(group))).toBe(true);
    });
});

// covers: spec 0006 AC-24 (the mocked groups line)
describe("mockGroupsMessage", () => {
    const base: ApiConfig = {
        baseUrl: BASE,
        realGroups: [],
        mockLatencyMs: 0,
        appEnv: "development",
    };

    it("names every group as mocked and none as real", () => {
        expect(mockGroupsMessage(base)).toBe(
            "MSW is answering: auth, roles, sessions, patients, visits, pickers, tenants, plans, billingRates, renewals, clinical, finance, staff, platformDashboard, support, messages, admins, profile, compliance, monitoring, reports, organization, announcements, training, platformSettings. Real: none.",
        );
    });

    it("splits the mocked and the real groups", () => {
        expect(mockGroupsMessage({ ...base, realGroups: ["auth"] })).toBe(
            "MSW is answering: roles, sessions, patients, visits, pickers, tenants, plans, billingRates, renewals, clinical, finance, staff, platformDashboard, support, messages, admins, profile, compliance, monitoring, reports, organization, announcements, training, platformSettings. Real: auth.",
        );
    });
});
