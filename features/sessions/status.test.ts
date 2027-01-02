import { describe, expect, it } from "vitest";

import {
    ENDED_STATUS_OPTIONS,
    SESSION_TAB_VALUES,
    STATUS_BY_TAB,
    sessionEndedReasonLabel,
    sessionStatusBadge,
} from "@/features/sessions/status";

// covers: spec 0008 AC-2 (tab to status), AC-3 (named ended statuses, neutral
// tone, a future status still reads), AC-6 (the Filters options), AC-16
// (ended reason labels)

describe("STATUS_BY_TAB (AC-2)", () => {
    it("sends ALL, ACTIVE and ENDED for the three tabs, All first", () => {
        expect(SESSION_TAB_VALUES).toEqual(["all", "active", "inactive"]);
        expect(STATUS_BY_TAB).toEqual({
            all: "ALL",
            active: "ACTIVE",
            inactive: "ENDED",
        });
    });
});

describe("ENDED_STATUS_OPTIONS (AC-6)", () => {
    it("offers the four ended statuses by name", () => {
        expect(ENDED_STATUS_OPTIONS).toEqual([
            { value: "LOGGED_OUT", label: "Logged out" },
            { value: "EXPIRED", label: "Expired" },
            { value: "TERMINATED", label: "Terminated" },
            { value: "REVOKED", label: "Revoked" },
        ]);
    });
});

describe("sessionStatusBadge (AC-3)", () => {
    it("shows an active session as a green Active badge", () => {
        expect(sessionStatusBadge("ACTIVE")).toEqual({
            label: "Active",
            tone: "success",
        });
    });

    it.each([
        ["LOGGED_OUT", "Logged out"],
        ["EXPIRED", "Expired"],
        ["TERMINATED", "Terminated"],
        ["REVOKED", "Revoked"],
    ])("names %s as %s in a neutral badge, never Inactive", (status, label) => {
        expect(sessionStatusBadge(status)).toEqual({ label, tone: "neutral" });
    });

    it("reads a status the backend adds later as a readable neutral badge", () => {
        const badge = sessionStatusBadge("SUSPENDED_BY_POLICY");

        expect(badge.tone).toBe("neutral");
        expect(badge.label).not.toBe("SUSPENDED_BY_POLICY");
        expect(badge.label.toLowerCase()).toContain("suspended");
    });
});

describe("sessionEndedReasonLabel (AC-16)", () => {
    it.each([
        ["LOGOUT", "Signed out"],
        ["IDLE_OR_MAX_LIFETIME", "Idle or time limit reached"],
        ["TERMINATED_BY_ADMIN", "Terminated by an admin"],
        ["PASSWORD_RESET", "Password reset"],
        ["PASSWORD_CHANGED", "Password changed"],
        ["ACCOUNT_DISABLED", "Account disabled"],
    ])("labels %s as %s", (reason, label) => {
        expect(sessionEndedReasonLabel(reason)).toBe(label);
    });

    it("returns null when no reason was recorded, so the screen shows Not recorded", () => {
        expect(sessionEndedReasonLabel(null)).toBeNull();
    });

    it("humanizes a reason it does not know", () => {
        expect(sessionEndedReasonLabel("SESSION_LIMIT")?.toLowerCase()).toBe(
            "session limit",
        );
    });
});
