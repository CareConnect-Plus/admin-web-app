import { describe, expect, it } from "vitest";

import { COURSES_STUB } from "@/features/training/stubs/courses";
import { MATRIX_STUB } from "@/features/training/stubs/matrix";

import {
    complianceBadges,
    complianceOf,
    formatFileSize,
    missingFrom,
    staffTypeLabels,
} from "./trainingLabels";

// covers: spec 0030 (figures counted from the rows, what a draft still needs)

describe("training labels", () => {
    it("shows file sizes as the Figma does", () => {
        expect([145e6, 2.4e6, 820e3, 10].map(formatFileSize)).toEqual([
            "145 MB",
            "2.4 MB",
            "820 KB",
            "1 KB",
        ]);
    });

    it("shows one chip for a course every staff type takes", () => {
        expect(staffTypeLabels(["senior-carer", "registered-nurse"])).toEqual([
            "Senior Carer",
            "Registered Nurse",
        ]);
        expect(staffTypeLabels(COURSES_STUB[1].staffTypes)).toEqual([
            "All staff types",
        ]);
    });

    it("leaves expiring and overdue courses out of the compliance rate", () => {
        const mary = MATRIX_STUB.find(c => c.fullName === "Mary Adekunle")!;
        expect(complianceOf(mary)).toEqual({
            required: 6,
            completed: 4,
            overdue: 1,
            expiring: 1,
            rate: 4 / 6,
        });
        expect(complianceBadges(mary).map(b => b.label)).toEqual([
            "1 Expiring",
            "1 Overdue",
        ]);
        expect(complianceBadges(MATRIX_STUB[0])[0].label).toBe(
            "Fully compliant",
        );
    });

    it("names what a draft still needs, only for the content it uses", () => {
        const [course] = COURSES_STUB;
        expect(missingFrom(course)).toEqual([]);
        expect(
            missingFrom({
                ...course,
                contentTypes: ["VIDEO", "ASSESSMENT"],
                validityMonths: null,
                video: null,
                document: null,
                passMark: null,
            }),
        ).toEqual([
            "a recertification validity",
            "the video",
            "the full assessment",
        ]);
    });
});
