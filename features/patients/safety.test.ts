import { describe, expect, it } from "vitest";

import {
    doseKey,
    draftChanged,
    patientClash,
    planClash,
    planWarnings,
    recordClash,
} from "@/features/patients/safety";
import type {
    CarePlanDetail,
    CarePlanVersion,
    Medication,
    PatientDetail,
} from "@/features/patients/types";

// covers: spec 0031 AC-18, AC-22, AC-23

const taken = (name: string, status = "ACTIVE") =>
    ({ name, status }) as Medication;
const version = (
    id: string,
    status: CarePlanVersion["status"],
    updatedAt: string | null = null,
) => ({ id, status, updatedAt }) as CarePlanVersion;

describe("planWarnings", () => {
    it.each([
        ["a first plan", [], [taken("RAMIPRIL ")], ["Ramipril"], []],
        ["one the old plan added", ["ramipril"], [taken("Ramipril")], [], []],
        ["one taken off since", ["Ramipril"], [], [], ["Ramipril"]],
        ["one that ended", [], [taken("Ramipril", "ENDED")], [], []],
        ["a new status", [], [taken("Ramipril", "PAUSED")], ["Ramipril"], []],
    ])("handles %s", (_, replaced, current, already, returning) => {
        expect(
            planWarnings(
                [{ name: "Ramipril" }],
                replaced.map(name => ({ name })),
                current,
            ),
        ).toEqual({ already, returning });
    });

    it("names a medication once, and skips one with no name", () => {
        const draft = [{ name: "Ramipril" }, { name: " ramipril" }, {}];
        expect(planWarnings(draft, [], [taken("Ramipril")]).already).toEqual([
            "ramipril",
        ]);
    });

    it("has nothing to say about a plan with no medication", () => {
        expect(planWarnings(undefined, undefined, [taken("Aspirin")])).toEqual({
            already: [],
            returning: [],
        });
    });
});

describe("draftChanged", () => {
    const seen = {
        version: version("2", "DRAFT", "a"),
        plan: { needsSummary: "Support" },
    } as CarePlanDetail;
    it.each([
        ["nothing", {}, false],
        ["its status", { version: version("2", "ACTIVE", "a") }, true],
        ["its save time", { version: version("2", "DRAFT", "b") }, true],
        ["only its words", { plan: { needsSummary: "More" } }, true],
    ])("notices a change to %s", (_, change, expected) => {
        const now = { ...seen, ...change } as CarePlanDetail;
        expect(draftChanged(seen, now)).toBe(expected);
    });
});

describe("patientClash", () => {
    const opened = {
        fullName: "Uche Okonkwo",
        careStatus: "CARE_ACTIVE",
        phone: "+2347012345678",
        address: null,
    } as PatientDetail;
    it.each([
        ["nothing changed", {}, "none"],
        ["an empty answer is now left out", { address: undefined }, "none"],
        ["only the care status moved", { careStatus: "ON_HOLD" }, "none"],
        ["the phone changed", { phone: "+2348000000000" }, "ask"],
        ["an empty answer was filled in", { address: "1 Road" }, "ask"],
        ["the NIN changed", { ninMasked: "*******1111" }, "ask"],
        ["they were discharged", { careStatus: "INACTIVE_CARE" }, "reload"],
    ])("answers when %s", (_, change, expected) => {
        const now = { ...opened, ...change } as PatientDetail;
        expect(patientClash(opened, now)).toBe(expected);
    });
});

describe("recordClash", () => {
    const allergy = { name: "Latex", severity: "MILD", notes: null };
    it.each([
        ["nothing changed", { ...allergy }, "none"],
        ["only the save time moved", { ...allergy, updatedAt: "b" }, "none"],
        ["the severity changed", { ...allergy, severity: "SEVERE" }, "ask"],
        ["a note was added", { ...allergy, notes: "Gloves" }, "ask"],
        ["the record is gone", undefined, "reload"],
    ])("answers when %s", (_, now, expected) => {
        expect(recordClash(allergy, now)).toBe(expected);
    });
});

describe("planClash", () => {
    const draft = version("2", "DRAFT", "a");
    const active = version("1", "ACTIVE");
    it.each([
        ["a first plan", null, [], "none"],
        ["a first plan someone else began", null, [draft], "reload"],
        ["the same draft", draft, [draft, active], "none"],
        ["a changed draft", draft, [version("2", "DRAFT", "b")], "ask"],
        ["an approved draft", draft, [version("2", "ACTIVE", "a")], "reload"],
        ["the same active plan", active, [active], "none"],
        ["an active plan with a new draft", active, [draft, active], "reload"],
        [
            "a replaced plan",
            active,
            [version("2", "ACTIVE"), version("1", "SUPERSEDED")],
            "ask",
        ],
        ["an ended plan", active, [version("1", "ENDED")], "reload"],
    ] as const)("answers for %s", (_, opened, versions, expected) => {
        expect(planClash(opened, versions)).toBe(expected);
    });
});

it("tells two doses of one drug apart, however the times are written", () => {
    const morning = {
        name: "Metformin",
        dosage: "500mg",
        frequency: "Once daily",
    };
    const saved = doseKey({ ...morning, doseTimes: "08:00" });
    expect(doseKey({ ...morning, times: ["8:00"] })).toBe(saved);
    expect(doseKey({ ...morning, times: ["20:00"] })).not.toBe(saved);
});
