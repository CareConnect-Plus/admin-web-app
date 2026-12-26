import { describe, expect, it } from "vitest";

import {
    SAFEGUARDING_NOW,
    SAFEGUARDING_STUB,
    THRESHOLD_EVENT_TITLE,
    findFlag,
    isOverdueFlag,
    overdueDays,
} from "./safeguarding";

// covers: spec 0015 (overdue after 48 hours unresolved, "Overdue N days",
// the threshold alert in the event log)

describe("isOverdueFlag", () => {
    const at = (iso: string) => ({ status: "OPEN" as const, raisedAt: iso });

    it("is overdue only once 48 hours have passed since it was raised", () => {
        const now = "2026-12-10T10:00:00+01:00";
        expect(isOverdueFlag(at("2026-12-08T10:01:00+01:00"), now)).toBe(false);
        expect(isOverdueFlag(at("2026-12-08T09:59:00+01:00"), now)).toBe(true);
    });

    it("is never overdue once resolved", () => {
        expect(
            isOverdueFlag(
                { status: "RESOLVED", raisedAt: "2026-11-01T09:00:00+01:00" },
                SAFEGUARDING_NOW,
            ),
        ).toBe(false);
    });
});

describe("overdueDays", () => {
    it("counts whole days past the deadline, at least 1", () => {
        const now = "2026-12-10T10:00:00+01:00";
        expect(
            overdueDays({ raisedAt: "2026-12-08T09:00:00+01:00" }, now),
        ).toBe(1);
        expect(
            overdueDays({ raisedAt: "2026-12-05T08:15:00+01:00" }, now),
        ).toBe(3);
    });
});

describe("SAFEGUARDING_STUB", () => {
    it("has the three overdue flags the banner counts", () => {
        const overdue = SAFEGUARDING_STUB.filter(f => isOverdueFlag(f));
        expect(overdue.map(f => f.ref)).toEqual([
            "SG-00043",
            "SG-00045",
            "SG-00042",
        ]);
    });

    it("logs the threshold alert on overdue flags, newest event first", () => {
        const flag = findFlag("SG-00042")!;
        expect(flag.events.map(e => e.title)).toEqual([
            THRESHOLD_EVENT_TITLE,
            "Incident raised by Sarah Eze",
        ]);
        expect(findFlag("SG-00044")!.events.map(e => e.title)).toEqual([
            "Message flagged by Ngozi Obi",
        ]);
    });

    it("gives every resolved flag its note, resolver and time", () => {
        for (const flag of SAFEGUARDING_STUB.filter(
            f => f.status === "RESOLVED",
        )) {
            expect(flag.reviewNote, flag.ref).toBeTruthy();
            expect(flag.resolvedBy?.role, flag.ref).toBe("Clinical Manager");
            expect(flag.resolvedAt, flag.ref).toBeTruthy();
        }
    });
});
