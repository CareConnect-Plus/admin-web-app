import { describe, expect, it } from "vitest";

import {
    applyIntake,
    conditionRecords,
    intakeOf,
} from "@/features/patients/intakeHealth";
import { PATIENTS_STUB } from "@/features/patients/stubs/patients";

// covers: spec 0031 AC-15 (the patient form never damages the clinical record)

const HEALTH = PATIENTS_STUB.find(item => item.id === "pc-119")!.health;
const BY = { name: "Ada Obi", role: "Tenant Admin", avatarUrl: null };
const AT = "2026-12-31T09:00:00.000Z";
const apply = (change: Partial<ReturnType<typeof intakeOf>>) =>
    applyIntake(HEALTH, { ...intakeOf(HEALTH), ...change }, BY, AT);

describe("applyIntake", () => {
    it("leaves the profile alone when no answer changed", () => {
        expect(apply({})).toBe(HEALTH);
    });

    it("stamps who saved a change, and when", () => {
        expect(apply({ conditions: ["Asthma"] })).toMatchObject({
            updatedAt: AT,
            updatedBy: BY,
        });
    });

    it("keeps the severity of an allergy whose reaction changed", () => {
        const [allergy] = intakeOf(HEALTH).allergies;
        const next = apply({ allergies: [{ ...allergy, reaction: "Hives" }] });
        expect(next.allergies[0]).toEqual({
            ...HEALTH.allergies[0],
            reaction: "Hives",
            author: "CLINICIAN",
            recordedAt: AT,
        });
    });

    it("records a new allergy with no severity, and a new medication with no time or route", () => {
        const before = intakeOf(HEALTH);
        const next = apply({
            allergies: [
                ...before.allergies,
                { id: "new-al", name: "Latex", reaction: "Rash", notes: "" },
            ],
            medications: [
                ...before.medications,
                {
                    id: "new-med",
                    name: "Aspirin",
                    dosage: "75 mg",
                    frequency: before.medications[0].frequency,
                },
            ],
        });
        expect(next.allergies.at(-1)).toMatchObject({
            name: "Latex",
            severity: null,
            author: "CLINICIAN",
            recordedAt: AT,
        });
        expect(next.medications.at(-1)).toMatchObject({
            name: "Aspirin",
            time: null,
            route: null,
        });
        expect(next.allergies[0]).toBe(HEALTH.allergies[0]);
        expect(next.medications[0]).toBe(HEALTH.medications[0]);
    });

    it("drops a waiting patient update only when its allergy is removed", () => {
        expect(HEALTH.conflict).not.toBeNull();
        expect(apply({ medications: [] }).conflict).toBe(HEALTH.conflict);
        expect(apply({ allergies: [] }).conflict).toBeNull();
    });

    it("does not touch mobility, cognition or devices", () => {
        const next = apply({ conditions: [], allergies: [], medications: [] });
        expect(next.mobility).toBe(HEALTH.mobility);
        expect(next.cognition).toBe(HEALTH.cognition);
        expect(next.devices).toBe(HEALTH.devices);
    });
});

describe("conditionRecords", () => {
    it("keeps a recorded condition with its author and notes, and adds the rest", () => {
        const [first] = HEALTH.diagnoses;
        expect(conditionRecords(HEALTH, [first.name, "Asthma"], AT)).toEqual([
            first,
            {
                id: "dx-Asthma",
                name: "Asthma",
                author: "CLINICIAN",
                recordedAt: AT,
                notes: "",
            },
        ]);
    });
});
