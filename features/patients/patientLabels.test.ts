import { describe, expect, it } from "vitest";

import {
    ageOf,
    formatPhone,
    keyOf,
    listText,
    maskNin,
    MOBILITY_LEVEL,
    planChanges,
    ROUTES,
    SEVERITY,
    styleOf,
    visitFrequencyText,
    wordOf,
} from "@/features/patients/patientLabels";

// covers: spec 0031 AC-4 (masked details), AC-5 (what a version changed)

describe("ageOf", () => {
    it("counts a year only once the birthday has come", () => {
        expect(ageOf("1950-09-20", new Date(2026, 8, 19))).toBe(75);
        expect(ageOf("1950-09-20", new Date(2026, 8, 20))).toBe(76);
    });
});

describe("patient details", () => {
    it("shows only the last four digits of a NIN", () => {
        expect(maskNin("*******7438")).toBe("**** **** 7438");
        expect(maskNin("68714867438")).toBe("**** **** 7438");
    });

    it("spaces a Nigerian number and leaves any other as it is", () => {
        expect(formatPhone("+2348101234567")).toBe("+234 810 123 4567");
        expect(formatPhone("+441234")).toBe("+441234");
    });
});

describe("open wire values", () => {
    it("finds a value by its code or its words, in any case", () => {
        expect(keyOf(MOBILITY_LEVEL, "bed bound")).toBe("BED_BOUND");
        expect(keyOf(SEVERITY, "SEVERE")).toBe("SEVERE");
        expect(keyOf(ROUTES, "Subcutaneous")).toBeNull();
    });

    it("still reads well for a value it does not know", () => {
        expect(wordOf(ROUTES, "ORAL")).toBe("Oral");
        expect(wordOf(ROUTES, "Subcutaneous")).toBe("Subcutaneous");
        expect(styleOf(SEVERITY, "VERY_BAD")).toEqual({
            label: "Very bad",
            tone: "neutral",
        });
        expect(visitFrequencyText("Twice weekly")).toBe("Twice a week");
    });
});

describe("planChanges", () => {
    it("names each changed part of the plan once", () => {
        expect(
            planChanges([
                "needsSummary",
                "routine.frequency",
                "routine.days",
                "medications[0].dosage",
                "somethingNew",
            ]),
        ).toEqual([
            "Care needs summary updated",
            "Visit routine updated",
            "Medication schedule updated",
            "Something new updated",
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
