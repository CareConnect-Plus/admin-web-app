import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    auditFileName,
    auditParams,
    auditWindow,
    isUuid,
    type AuditFilterValues,
} from "./filters";

// covers: spec 0020 AC-3 (what is sent), AC-6 (the file's name), AC-11 (a
// broken record link)

const OFF: AuditFilterValues = {
    event: "",
    actor: null,
    entity: "",
    period: null,
    range: null,
};
const DECEMBER = { from: "2026-12-01", to: "2026-12-28" };

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-30T12:00Z") });
});
afterEach(() => vi.useRealTimers());

describe("auditWindow", () => {
    it.each([
        ["7d", "2026-12-24"],
        ["30d", "2026-12-01"],
        ["90d", "2026-10-02"],
    ] as const)("%s counts today as one of its days", (period, from) => {
        expect(auditWindow({ period, range: null })).toEqual({
            from,
            to: "2026-12-30",
        });
    });

    it("ends on the day in Lagos, an hour ahead of UTC", () => {
        vi.setSystemTime(new Date("2026-12-30T22:59Z"));
        expect(auditWindow({ period: "7d", range: null })?.to).toBe(
            "2026-12-30",
        );
        vi.setSystemTime(new Date("2026-12-30T23:00Z"));
        expect(auditWindow({ period: "7d", range: null })?.to).toBe(
            "2026-12-31",
        );
    });

    it("has no days for all time, even with a range left in the link", () => {
        expect(auditWindow({ period: null, range: DECEMBER })).toBeNull();
    });

    it("falls back to the last 30 days when a custom link has no range", () => {
        expect(auditWindow({ period: "custom", range: null })).toEqual({
            from: "2026-12-01",
            to: "2026-12-30",
        });
    });
});

describe("auditParams", () => {
    it("sends nothing for a filter that is off", () => {
        expect(auditParams({ filters: OFF, search: "" })).toEqual({});
    });

    it("sends every filter under the API's own names", () => {
        expect(
            auditParams({
                filters: {
                    event: "PLAN_UPDATED",
                    entity: "PLAN",
                    actor: "someone",
                    period: "custom",
                    range: DECEMBER,
                },
                search: "max",
            }),
        ).toEqual({
            event: "PLAN_UPDATED",
            entity: "PLAN",
            actorId: "someone",
            search: "max",
            ...DECEMBER,
        });
    });
});

describe("auditFileName", () => {
    it("names the days only when there are some", () => {
        expect(auditFileName(OFF)).toBe("platform-audit-log.csv");
        expect(
            auditFileName({ ...OFF, period: "custom", range: DECEMBER }),
        ).toBe("platform-audit-log-2026-12-01-to-2026-12-28.csv");
    });
});

describe("isUuid", () => {
    it.each([
        ["e0000000-0000-4000-8000-000000000001", true],
        ["E0000000-0000-4000-8000-00000000000A", true],
        ["", false],
        ["filters", false],
        ["export", false],
        ["..", false],
        ["TEN-1011", false],
        ["e0000000-0000-4000-8000-000000000001/export", false],
    ])("%j is %s", (id, answer) => {
        expect(isUuid(id)).toBe(answer);
    });
});
