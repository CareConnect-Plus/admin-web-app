import { describe, expect, it } from "vitest";

import { slaDeadlineLabel, slaStatusLabel } from "./ticketLabels";

// covers: spec 0027 AC-3, the SLA wording in the table and on the ticket

const NOW = new Date("2026-12-30T12:00:00Z");

describe("SLA labels", () => {
    it.each([
        [
            "BREACHED",
            "2026-12-30T09:45:00Z",
            "SLA Breached (-2h 15m)",
            "Breached by 2h 15m",
        ],
        [
            "BREACHED",
            "2026-12-30T11:12:00Z",
            "SLA Breached (-48m)",
            "Breached by 48m",
        ],
        [
            "AT_RISK",
            "2026-12-30T14:35:00Z",
            "At Risk (2h 35m left)",
            "Due in 2h 35m",
        ],
        [
            "ON_TRACK",
            "2026-12-31T02:10:00Z",
            "14h 10m remaining",
            "Due in 14h 10m",
        ],
        ["MET", "2026-12-28T12:00:00Z", "SLA Met", "Met"],
        ["MISSED", "2026-12-28T12:00:00Z", "SLA Missed", "Missed"],
    ] as const)("words %s due %s", (slaStatus, slaDueAt, table, page) => {
        expect(slaDeadlineLabel({ slaStatus, slaDueAt }, NOW)).toBe(table);
        expect(slaStatusLabel({ slaStatus, slaDueAt }, NOW)).toBe(page);
    });

    it("leaves the time out when there is no deadline", () => {
        const sla = { slaStatus: "BREACHED", slaDueAt: null } as const;
        expect(slaDeadlineLabel(sla, NOW)).toBe("SLA Breached");
        expect(slaStatusLabel(sla, NOW)).toBe("Breached");
        const none = { slaStatus: null, slaDueAt: null };
        expect(slaDeadlineLabel(none, NOW)).toBeNull();
    });
});
