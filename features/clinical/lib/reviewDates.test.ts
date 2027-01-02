import { afterEach, describe, expect, it, vi } from "vitest";

import { todayInLagos } from "@/features/clinical/hooks/useReviewControllers";

import { nextDueFrom } from "./reviewDates";

// covers: spec 0011 AC-18 (the due date, and "today" in Lagos)

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

describe("nextDueFrom", () => {
    it.each([
        ["TWO_WEEK", "2027-01-14"],
        ["MONTHLY", "2027-01-31"],
        ["QUARTERLY", "2027-03-31"],
        ["ANNUALLY", "2027-12-31"],
    ] as const)("counts one %s cycle", (cycle, due) => {
        expect(nextDueFrom("2026-12-31", cycle)).toBe(due);
    });

    it("stays inside a shorter month", () => {
        expect(nextDueFrom("2027-01-31", "MONTHLY")).toBe("2027-02-28");
    });
});

describe("todayInLagos", () => {
    it("is the Lagos day, whatever the browser's time zone", () => {
        vi.stubEnv("TZ", "America/New_York");
        // 00:30 on 2 January in Lagos, still 1 January in New York.
        vi.useFakeTimers({ now: new Date("2027-01-01T23:30:00Z") });
        expect(new Date().getDate()).toBe(1);
        expect(todayInLagos()).toBe("2027-01-02");
        expect(nextDueFrom(todayInLagos(), "TWO_WEEK")).toBe("2027-01-16");
    });
});
