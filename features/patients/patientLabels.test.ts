import { beforeEach, describe, expect, it, vi } from "vitest";

import { exportPatientRecord } from "@/features/patients/exportPatient";
import {
    ageOf,
    formatPhone,
    listText,
    maskNin,
    planChanges,
    visitDays,
} from "@/features/patients/patientLabels";
import { PATIENTS_STUB } from "@/features/patients/stubs/patients";
import { downloadCsv } from "@/lib/csv";

// covers: spec 0031 AC-4 (masked details), AC-5 (what a version changed)

vi.mock("@/lib/csv", () => ({ downloadCsv: vi.fn() }));

const uche = PATIENTS_STUB.find(patient => patient.id === "pc-119")!;
const [draft, approved] = uche.carePlans;

describe("ageOf", () => {
    it("counts a year only once the birthday has come", () => {
        expect(ageOf("1950-09-20", new Date(2026, 8, 19))).toBe(75);
        expect(ageOf("1950-09-20", new Date(2026, 8, 20))).toBe(76);
    });
});

describe("patient details", () => {
    it("shows only the last four digits of a NIN", () => {
        expect(maskNin("68714867438")).toBe("**** **** 7438");
    });

    it("spaces a Nigerian number and leaves any other as it is", () => {
        expect(formatPhone("+2348101234567")).toBe("+234 810 123 4567");
        expect(formatPhone("+441234")).toBe("+441234");
    });
});

describe("visitDays", () => {
    it("names each day, or says every day for a daily plan", () => {
        expect(visitDays(approved)).toBe("Monday, Wednesday, Friday");
        expect(visitDays(draft)).toBe("Every day");
    });
});

describe("planChanges", () => {
    it("lists what the draft changed from the version before", () => {
        expect(planChanges(draft, approved)).toEqual([
            "Visit frequency: three times a week → daily",
            "Visit days: Monday, Wednesday, Friday → Every day",
            "Care needs updated",
        ]);
    });

    it("lists nothing when only the medication ids differ", () => {
        const copy = {
            ...approved,
            medications: approved.medications.map(dose => ({
                ...dose,
                id: `new-${dose.id}`,
            })),
        };
        expect(planChanges(copy, approved)).toEqual([]);
    });

    it("notices a changed task", () => {
        const next = { ...approved, tasks: approved.tasks.slice(1) };
        expect(planChanges(next, approved)).toEqual(["Care tasks updated"]);
    });

    it("notices a changed dose", () => {
        const [first, ...rest] = approved.medications;
        const next = {
            ...approved,
            medications: [{ ...first, dosage: "5 mg" }, ...rest],
        };
        expect(planChanges(next, approved)).toEqual([
            "Medication schedule updated",
        ]);
    });
});

describe("listText", () => {
    it.each([
        [[], ""],
        [["A"], "A"],
        [["A", "B"], "A and B"],
        [["A", "B", "C"], "A, B and C"],
    ])("joins %j", (items, text) => expect(listText(items)).toBe(text));
});

describe("exportPatientRecord", () => {
    beforeEach(() => vi.mocked(downloadCsv).mockClear());

    it("names the approved plan and never the full NIN", () => {
        exportPatientRecord(uche);

        expect(downloadCsv).toHaveBeenCalledOnce();
        const [file, , rows] = vi.mocked(downloadCsv).mock.calls[0];
        expect(file).toBe("patient-PC-000119.csv");
        expect(rows).toContainEqual(["NIN", "**** **** 7438"]);
        expect(rows).toContainEqual(["Current care plan", "Version 1"]);
        expect(JSON.stringify(rows)).not.toContain(uche.nin);
    });
});
