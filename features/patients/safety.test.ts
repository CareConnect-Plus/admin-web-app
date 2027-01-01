import { describe, expect, it } from "vitest";

import { doseKey, planClash, planWarnings } from "@/features/patients/safety";
import type { CarePlanVersion, Medication } from "@/features/patients/types";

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
