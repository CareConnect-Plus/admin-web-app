import { describe, expect, it } from "vitest";

import {
    daysProblem,
    parseTimes,
    readDays,
    readTimes,
    timesProblem,
} from "@/features/patients/doses";
import {
    compareUpdate,
    toMedicationInput,
    toStatusInput,
} from "@/features/patients/healthRecords";
import { splitName } from "@/features/patients/hooks/usePatientFormController";
import {
    readCareTasks,
    withCareTasks,
    withIntakeAnswers,
} from "@/features/patients/labelledLines";
import { toPlanInput, toPlanValues } from "@/features/patients/planValues";
import { mockPatientId, seedPatients } from "@/mocks/fixtures/patients";

// covers: spec 0031 AC-3, AC-5, AC-6, AC-7 and its API decisions (2027-01-01)

const uche = () =>
    seedPatients().find(({ detail }) => detail.id === mockPatientId(119))!;

describe("dose times and days", () => {
    it("asks for as many times as the frequency takes", () => {
        expect(timesProblem("Twice daily", "8:00, 20:00")).toBeNull();
        expect(timesProblem("Twice daily", "08:00")).toBe(
            "Enter 2 times, such as 08:00, 14:00",
        );
        expect(timesProblem("Once daily", "")).toBe("Enter the scheduled time");
        expect(timesProblem("Once daily", "25:00")).toMatch(/24 hour time/);
        expect(timesProblem("As needed", "")).toBeNull();
        expect(timesProblem("Every other day", "08:00, 09:00")).toBeNull();
    });

    it("asks for two days only when it is taken twice weekly", () => {
        expect(daysProblem("Twice weekly", ["MON"])).toBe("Choose 2 days");
        expect(daysProblem("Twice weekly", ["MON", "THU"])).toBeNull();
        expect(daysProblem("Once daily", [])).toBeNull();
    });

    it("reads times and days however they are joined", () => {
        expect(parseTimes("8:00 20:00")).toEqual(["08:00", "20:00"]);
        expect(readTimes('["08:00","20:00"]')).toEqual(["08:00", "20:00"]);
        expect(readDays("Mon, Thu")).toEqual(["MON", "THU"]);
        expect(readTimes(null)).toEqual([]);
    });
});

describe("answers kept in notes", () => {
    it("adds walking, aids and medical information after the notes", () => {
        expect(
            withIntakeAnswers("Hip surgery", {
                canWalk: false,
                mobilityAids: ["Wheelchair", "Crutches"],
                medicalInfo: " Pacemaker ",
            }),
        ).toBe(
            "Hip surgery\n\nAble to walk: No\nMobility aids: Wheelchair, Crutches\nMedical information: Pacemaker",
        );
    });

    it("gives back the note and the tasks it was given", () => {
        const text = withCareTasks("Gentle handling", ["MEDICATION", "MEALS"]);
        expect(readCareTasks(text)).toEqual({
            note: "Gentle handling",
            tasks: ["MEDICATION", "MEALS"],
        });
    });

    it("leaves a line it did not write in the note", () => {
        const text = "Care tasks: Medication support, something else";
        expect(readCareTasks(text)).toEqual({ note: text, tasks: [] });
    });
});

describe("a care plan", () => {
    it("is the same after it goes through the form", () => {
        const { plan } = uche().plans[1];
        expect(toPlanInput(toPlanValues(plan, null))).toEqual(plan);
    });

    it("works out the length of a custom visit", () => {
        const values = toPlanValues(uche().plans[1].plan, null);
        const input = toPlanInput({
            ...values,
            duration: "CUSTOM",
            startTime: "9:00",
            endTime: "9:45",
        });
        expect(input?.routine).toMatchObject({
            durationMinutes: 45,
            startTime: "09:00",
        });
    });
});

describe("health profile bodies", () => {
    it("keeps the route and dates the medication dialog does not ask for", () => {
        const before = {
            ...uche().health.medications[0],
            startDate: "2026-11-01",
        };
        expect(
            toMedicationInput(
                {
                    name: "Ramipril",
                    dosage: "5 mg",
                    frequency: "As needed",
                    times: "10:00",
                    days: "MON",
                    reason: "Review",
                },
                before,
            ),
        ).toMatchObject({
            dosage: "5 mg",
            route: "Oral",
            startDate: "2026-11-01",
            times: [],
            daysOfWeek: [],
            reason: "Review",
        });
    });

    it("sends cognition back unchanged with a new mobility status", () => {
        expect(
            toStatusInput(
                { mobility: "INDEPENDENT", reason: "Recovered" },
                uche().health.status,
            ),
        ).toEqual({
            mobilityStatus: "Independent",
            cognitionStatus: "Occasionally disoriented",
            reason: "Recovered",
        });
    });

    it("puts a patient update beside the record it would change", () => {
        const { health } = uche();
        const { current, proposed } = compareUpdate(
            health.pendingUpdates[0],
            health,
        );
        expect(current).toMatchObject({
            name: "Penicillin",
            severity: "SEVERE",
        });
        expect(proposed).toMatchObject({
            name: "Penicillin",
            severity: "MILD",
        });
    });

    it("shows an update for no known record by its summary", () => {
        const { health } = uche();
        const update = {
            ...health.pendingUpdates[0],
            targetId: null,
            proposed: null,
        };
        expect(compareUpdate(update, health)).toEqual({
            current: null,
            proposed: { name: update.summary, severity: null, lines: [] },
        });
    });
});

describe("splitName", () => {
    it.each([
        ["Uche Okonkwo", "Uche", "Okonkwo"],
        ["Ada Grace Obi", "Ada Grace", "Obi"],
        ["Ada", "Ada", ""],
        [null, "", ""],
    ])("splits %j", (name, firstName, lastName) =>
        expect(splitName(name)).toEqual({ firstName, lastName }),
    );
});
