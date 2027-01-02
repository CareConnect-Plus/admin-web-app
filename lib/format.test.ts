import { describe, expect, it } from "vitest";

import {
    humanizeEnum,
    formatActivityTime,
    formatClock,
    formatDate,
    formatDateTime,
    formatElapsed,
    formatHour,
    formatMoney,
    formatFileSize,
    formatNumber,
    formatPrice,
    formatTime,
    isTodayInLagos,
    toIsoDate,
} from "./format";

// Spec 0001, Value sourcing: Dates, numbers and money rows.

describe("formatDate / formatTime / formatDateTime", () => {
    it("shows the Lagos calendar date as d MMM yyyy", () => {
        expect(formatDate("2026-11-30T13:05:00Z")).toBe("30 Nov 2026");
    });

    it("shows 24 hour Lagos time, one hour ahead of UTC", () => {
        expect(formatTime("2026-11-30T13:05:00Z")).toBe("14:05");
    });

    it("shows a chart's hour in Lagos, with minutes only off the hour", () => {
        expect(formatHour("2026-11-30T23:00:00Z")).toBe("12AM");
        expect(formatHour("2026-11-30T11:00:00Z")).toBe("12PM");
        expect(formatHour("2026-11-30T05:30:00Z")).toBe("6:30AM");
    });

    it("joins date and time with a comma", () => {
        expect(formatDateTime("2026-11-30T13:05:00Z")).toBe(
            "30 Nov 2026, 14:05",
        );
    });

    it("accepts a Date, an ISO string and a timestamp alike", () => {
        const iso = "2026-01-05T08:00:00Z";
        expect(formatDate(new Date(iso))).toBe("5 Jan 2026");
        expect(formatDate(Date.parse(iso))).toBe("5 Jan 2026");
    });

    it("rolls a late UTC evening over to the next Lagos day", () => {
        expect(formatDate("2026-12-31T23:30:00Z")).toBe("1 Jan 2027");
        expect(formatTime("2026-12-31T23:30:00Z")).toBe("00:30");
    });
});

describe("toIsoDate", () => {
    it("returns the Lagos calendar day, not the UTC day", () => {
        expect(toIsoDate("2026-11-30T23:30:00Z")).toBe("2026-12-01");
    });

    it("keeps the same day when Lagos and UTC agree", () => {
        expect(toIsoDate("2026-11-30T10:00:00Z")).toBe("2026-11-30");
    });
});

describe("isTodayInLagos", () => {
    it("compares calendar days in Lagos, not UTC", () => {
        // 23:30 UTC on 30 Nov is 00:30 on 1 Dec in Lagos (UTC+1).
        expect(
            isTodayInLagos("2026-11-30T23:30:00Z", "2026-12-01T09:00:00Z"),
        ).toBe(true);
        expect(
            isTodayInLagos("2026-11-30T22:30:00Z", "2026-12-01T09:00:00Z"),
        ).toBe(false);
    });

    it("is false for tomorrow", () => {
        expect(
            isTodayInLagos("2026-12-02T08:00:00Z", "2026-12-01T09:00:00Z"),
        ).toBe(false);
    });
});

describe("formatActivityTime", () => {
    const now = new Date("2026-11-30T12:00:00Z");
    const ago = (ms: number) => new Date(now.getTime() - ms);
    const MIN = 60_000;
    const HR = 60 * MIN;

    it("says Just now under a minute", () => {
        expect(formatActivityTime(ago(30_000), now)).toBe("Just now");
    });

    it("uses the singular for one minute", () => {
        expect(formatActivityTime(ago(MIN), now)).toBe("1 min ago");
    });

    it("counts minutes under an hour", () => {
        expect(formatActivityTime(ago(2 * MIN), now)).toBe("2 mins ago");
        expect(formatActivityTime(ago(59 * MIN), now)).toBe("59 mins ago");
    });

    it("switches to hours at 60 minutes, singular for one", () => {
        expect(formatActivityTime(ago(HR), now)).toBe("1 hr ago");
        expect(formatActivityTime(ago(3 * HR), now)).toBe("3 hrs ago");
    });

    it("rounds hours down just under a day", () => {
        expect(formatActivityTime(ago(24 * HR - MIN), now)).toBe("23 hrs ago");
    });

    it("shows the full date and time from 24 hours on", () => {
        const value = ago(25 * HR);
        expect(formatActivityTime(value, now)).toBe(formatDateTime(value));
        expect(formatActivityTime(ago(24 * HR), now)).toBe(
            formatDateTime(ago(24 * HR)),
        );
    });

    it("shows the full date and time for a future value", () => {
        const future = new Date(now.getTime() + 5 * MIN);
        expect(formatActivityTime(future, now)).toBe(formatDateTime(future));
    });
});

describe("formatNumber / formatMoney", () => {
    it("groups thousands and never abbreviates", () => {
        expect(formatNumber(12480)).toBe("12,480");
        expect(formatNumber(3_250_000)).toBe("3,250,000");
    });

    it("formats naira with the ₦ symbol and two decimals", () => {
        expect(formatMoney(12480)).toBe("₦12,480.00");
        expect(formatMoney(1234.5)).toBe("₦1,234.50");
        expect(formatMoney(0)).toBe("₦0.00");
    });

    // covers: spec 0012 (a wallet in its own currency)
    it("uses another currency, and never throws on a code it does not know", () => {
        expect(formatMoney(1234.5, "NGN")).toBe("₦1,234.50");
        expect(formatMoney(1234.5, "USD")).toMatch(/1,234\.50/);
        expect(formatMoney(1234.5, "USD")).not.toContain("₦");
        expect(formatMoney(1234, "credits")).toBe("1,234 credits");
    });

    // covers: spec 0022 (subscription prices)
    it("shows a price's kobo only when there are any", () => {
        expect(formatPrice(450000)).toBe("₦450,000");
        expect(formatPrice(0)).toBe("₦0");
        expect(formatPrice(1234.5)).toBe("₦1,234.50");
    });
});

// covers: spec 0005 AC-5 (humanizeEnum)
describe("humanizeEnum", () => {
    it("turns an enum value into a sentence case label", () => {
        expect(humanizeEnum("LOGGED_OUT")).toBe("Logged out");
        expect(humanizeEnum("MFA_REQUIRED")).toBe("Mfa required");
        expect(humanizeEnum("ACTIVE")).toBe("Active");
    });

    it("collapses runs of underscores and spaces, and trims", () => {
        expect(humanizeEnum("logged_out")).toBe("Logged out");
        expect(humanizeEnum("LOGGED__OUT")).toBe("Logged out");
        expect(humanizeEnum("_ IDLE_ OR__MAX _")).toBe("Idle or max");
    });

    it("returns an empty string for an empty or blank value", () => {
        expect(humanizeEnum("")).toBe("");
        expect(humanizeEnum("___")).toBe("");
    });

    it("never throws on a value it has not seen", () => {
        expect(humanizeEnum("SOME_NEW_STATUS_2027")).toBe(
            "Some new status 2027",
        );
    });
});

// covers: spec 0017 (the live visit map's clock and running time)
describe("formatClock / formatElapsed", () => {
    it("shows the Lagos time with seconds", () => {
        expect(formatClock("2026-12-08T09:32:05Z")).toBe("10:32:05");
    });

    it("shows minutes and seconds, adding hours past an hour", () => {
        expect(formatElapsed(1920)).toBe("32m 00s");
        expect(formatElapsed(3930)).toBe("1h 05m 30s");
        expect(formatElapsed(-5)).toBe("0m 00s");
    });
});

describe("formatFileSize", () => {
    it("reads as the Figma does", () => {
        expect([145e6, 2.4e6, 820e3, 10].map(formatFileSize)).toEqual([
            "145 MB",
            "2.4 MB",
            "820 KB",
            "1 KB",
        ]);
    });
});
