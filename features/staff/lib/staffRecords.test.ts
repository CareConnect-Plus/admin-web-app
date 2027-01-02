import { describe, expect, it } from "vitest";

import type {
    Payout,
    StaffDetail,
    StaffRow,
    StaffType,
} from "@/features/staff/types";
import { MOCK_CARERS } from "@/mocks/fixtures/patients";
import { seedStaff } from "@/mocks/fixtures/staff";

import {
    distinctNames,
    formatFileSize,
    isCarer,
    newestPayouts,
    roleLabel,
    sameInvitation,
    sameStaff,
    sameStatus,
    sameType,
    staffName,
    statusMessage,
    visitsPath,
} from "./staffRecords";

// covers: spec 0012 Value sourcing, Checks before a save

const person = (
    changes: Partial<StaffDetail> = {},
    row: Partial<StaffRow> = {},
): StaffDetail => {
    const { detail } = seedStaff().people.find(
        ({ detail: { staff } }) => staff.id === MOCK_CARERS[0].id,
    )!;
    return { ...detail, ...changes, staff: { ...detail.staff, ...row } };
};
const change = (
    changes: Partial<NonNullable<StaffDetail["statusChange"]>> = {},
) => ({
    status: "DEACTIVATED" as const,
    reason: "Resigned",
    details: null,
    effectiveOn: "2027-02-01",
    scheduled: true,
    ...changes,
});

describe("names and roles", () => {
    it("falls back from the name to the email, then to Not recorded", () => {
        expect(staffName(person().staff)).toBe("Sarah Eze");
        expect(
            staffName(person({}, { fullName: null, email: "a@b.co" }).staff),
        ).toBe("a@b.co");
        expect(
            staffName(person({}, { fullName: null, email: null }).staff),
        ).toBe("Not recorded");
    });

    it("gives a role it does not know in words", () => {
        expect(roleLabel("CARER")).toBe("Carer");
        expect(roleLabel("CARE_LEAD")).toBe("Care lead");
        expect(roleLabel(null)).toBe("Not recorded");
    });

    it("treats only the exact role CARER as a carer (AC-21)", () => {
        expect(isCarer(person())).toBe(true);
        expect(isCarer(person({}, { role: "SUPERVISOR" }))).toBe(false);
        expect(isCarer(person({}, { role: null }))).toBe(false);
    });
});

describe("what counts as changed meanwhile (AC-5, AC-6)", () => {
    it("compares the status and the scheduled change", () => {
        const before = person({ statusChange: change() });
        expect(sameStatus(before, person({ statusChange: change() }))).toBe(
            true,
        );
        for (const other of [
            person({ statusChange: null }),
            person({ statusChange: change({ effectiveOn: "2027-02-02" }) }),
            person({ statusChange: change({ scheduled: false }) }),
            person({ statusChange: change({ status: "SUSPENDED" }) }),
            person({ statusChange: change() }, { status: "SUSPENDED" }),
        ])
            expect(sameStatus(before, other)).toBe(false);
    });

    it("leaves an edit out of a status action's check", () => {
        expect(sameStatus(person(), person({}, { fullName: "New Name" }))).toBe(
            true,
        );
    });

    it("compares an invitation by its status and expiry", () => {
        const before = person({ inviteExpiresAt: "2027-01-05T10:00:00Z" });
        expect(sameInvitation(before, { ...before })).toBe(true);
        expect(
            sameInvitation(
                before,
                person({ inviteExpiresAt: "2027-01-09T10:00:00Z" }),
            ),
        ).toBe(false);
    });

    it("compares every value Edit Staff can change, and no other", () => {
        const before = person();
        for (const other of [
            person({}, { fullName: "New Name" }),
            person({}, { staffTypeId: "other" }),
            person({}, { payBandId: "other" }),
            person({ supervisorId: "other" }),
            person({ startDate: "2020-01-01" }),
        ])
            expect(sameStaff(before, other)).toBe(false);
        expect(
            sameStaff(before, person({ phone: "1" }, { status: "SUSPENDED" })),
        ).toBe(true);
    });

    it("reads a key left out the same as an empty one", () => {
        const left = person({ supervisorId: null });
        const without: Partial<StaffDetail> = { ...left };
        delete without.supervisorId;
        expect(sameStaff(left, without as StaffDetail)).toBe(true);
    });

    it("compares a staff type whatever the order of its bands and competencies", () => {
        const band = (id: string) => ({ id, name: id, hourlyRate: 1 });
        const type = {
            ...seedStaff().types[0].type,
            carersAssigned: 1,
            payBands: [band("a"), band("b")],
            competencies: ["X", "Y"],
        } satisfies StaffType;
        expect(
            sameType(type, {
                ...type,
                payBands: [band("b"), band("a")],
                competencies: ["Y", "X"],
                carersAssigned: 9,
            }),
        ).toBe(true);
        expect(sameType(type, { ...type, payBands: [band("a")] })).toBe(false);
        expect(sameType(type, { ...type, competencies: ["X"] })).toBe(false);
        expect(sameType(type, { ...type, description: "New" })).toBe(false);
    });
});

describe("lists and sizes", () => {
    it("puts the newest payout first, and those with no date last (AC-21)", () => {
        const payout = (id: string, initiatedAt: string | null) =>
            ({ id, initiatedAt }) as Payout;
        const given = [
            payout("none", null),
            payout("old", "2026-01-01T00:00:00Z"),
            payout("new", "2026-09-01T00:00:00Z"),
        ];
        expect(newestPayouts(given).map(({ id }) => id)).toEqual([
            "new",
            "old",
            "none",
        ]);
        expect(given[0].id).toBe("none");
    });

    it("gives each competency name once, whatever its capitals (AC-24)", () => {
        expect(
            distinctNames(["Safeguarding", " first aid ", "First Aid", ""]),
        ).toEqual(["first aid", "Safeguarding"]);
    });

    it.each([
        [0, "0 B"],
        [999, "999 B"],
        [1000, "1 KB"],
        [340_000, "340 KB"],
        [1_000_000, "1.0 MB"],
        [1_150_000, "1.1 MB"],
    ])("shows %d bytes as %s (AC-20)", (bytes, text) => {
        expect(formatFileSize(bytes)).toBe(text);
    });

    it("builds the link to one person's visits (AC-17, AC-18)", () => {
        expect(visitsPath("a&b")).toBe("/visits?visits_carerId=a%26b");
        expect(visitsPath("1", "upcoming")).toBe(
            "/visits?visits_tab=upcoming&visits_carerId=1",
        );
    });
});

describe("statusMessage", () => {
    it("gives the date of a scheduled change, and not a new status (AC-16)", () => {
        expect(statusMessage(person({ statusChange: change() }))).toEqual([
            "Sarah Eze’s deactivation is scheduled",
            "It takes effect on 1 Feb 2027.",
        ]);
    });

    it.each([
        [0, "They cannot sign in."],
        [
            1,
            "They cannot sign in. 1 upcoming visit still needs another person.",
        ],
        [
            3,
            "They cannot sign in. 3 upcoming visits still need another person.",
        ],
    ])("counts %d visits that need someone else", (visitsToReassign, text) => {
        expect(
            statusMessage(
                person({ visitsToReassign }, { status: "SUSPENDED" }),
            ),
        ).toEqual(["Sarah Eze is suspended", text]);
    });

    it("says what the API answered after reinstating, pending or active", () => {
        expect(statusMessage(person())[0]).toBe("Sarah Eze is active");
        expect(
            statusMessage(person({}, { status: "PENDING_VERIFICATION" })),
        ).toEqual([
            "Sarah Eze is pending verification",
            "They are waiting for an identity check.",
        ]);
    });

    it("still reads well for a status it does not know", () => {
        const status = "ON_LEAVE" as StaffRow["status"];
        expect(statusMessage(person({}, { status }))[0]).toBe(
            "Sarah Eze’s status is now on leave",
        );
    });
});
