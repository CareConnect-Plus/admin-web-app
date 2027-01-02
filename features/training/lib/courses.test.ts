import { describe, expect, it } from "vitest";

import {
    complianceBadges,
    contentLabel,
    percentText,
} from "@/features/training/trainingLabels";
import type { CourseDetail } from "@/features/training/types";
import { seedTraining } from "@/mocks/fixtures/training";

import {
    fromRows,
    holdsInput,
    isHttpsLink,
    missingFrom,
    publishText,
    sameCourse,
    toRows,
    validityText,
} from "./courses";

// covers: spec 0030 AC-3, AC-5 to AC-8, AC-10 (the rules behind the screens)

const course = (over: Partial<CourseDetail> = {}): CourseDetail => ({
    ...seedTraining().courses[0],
    ...over,
});

describe("course rules", () => {
    it.each([
        ["https://videos.example.com/a", true],
        ["HTTPS://videos.example.com/a", true],
        ["http://videos.example.com/a", false],
        ["javascript:alert(1)//https://", false],
        [" https://videos.example.com", false],
        ["https://", false],
        [null, false],
    ])("opens %s: %s", (link, opens) => {
        expect(isHttpsLink(link)).toBe(opens);
    });

    it("names what is missing, and never the validity", () => {
        expect(missingFrom(course({ validityMonths: null }))).toEqual([]);
        expect(
            missingFrom(
                course({
                    description: null,
                    staffTypes: [],
                    materials: [],
                    questions: [],
                    passMark: 0,
                    maxAttempts: 11,
                }),
            ),
        ).toEqual([
            "a description",
            "a staff type",
            "a material",
            "a question",
            "a pass mark from 1 to 100",
            "attempts from 1 to 10",
        ]);
    });

    it("says what a publish does", () => {
        expect(publishText("Fire", ["Nurse", "Carer"], null)).toBe(
            "Fire will be assigned to every active Nurse and Carer, due in 30 days. Certificate: Does not expire. They will be told now, and this cannot be taken back.",
        );
        expect(validityText(1)).toBe("1 month");
    });

    it("sees a change to any content, and not to the order of staff types", () => {
        const [video, reading] = course().materials;
        expect(
            sameCourse(
                course(),
                course({ staffTypes: course().staffTypes.toReversed() }),
            ),
        ).toBe(true);
        for (const change of [
            { name: "Other" },
            { validityMonths: null },
            { materials: [reading, video] },
            { questions: [] },
            { passMark: 1 },
            { maxAttempts: 1 },
            { status: "ARCHIVED" as const },
        ])
            expect(sameCourse(course(), course(change))).toBe(false);
    });

    it("knows its own save, even with ids the server added", () => {
        const now = course();
        const input = {
            name: now.name,
            description: now.description!,
            validityMonths: 12,
            staffTypeIds: now.staffTypes.map(({ id }) => id),
            materials: fromRows(toRows(now.materials)).map(item => ({
                ...item,
                id: undefined,
            })),
            questions: fromRows(toRows(now.questions)),
            publish: true,
        };
        expect(holdsInput(now, input)).toBe(true);
        expect(holdsInput(now, { ...input, name: "Other" })).toBe(false);
        expect(holdsInput(now, { ...input, publish: false })).toBe(false);
    });
});

describe("training labels", () => {
    it("shows counts first, then the status", () => {
        const labels = (expiring: number, overdue: number, status: string) =>
            complianceBadges({
                expiring,
                overdue,
                status: status as "COMPLIANT",
            }).map(({ label }) => label);
        expect(labels(1, 2, "OVERDUE")).toEqual(["1 Expiring", "2 Overdue"]);
        expect(labels(0, 0, "IN_PROGRESS")).toEqual(["In progress"]);
        expect(labels(0, 0, "ON_HOLD")).toEqual(["On hold"]);
    });

    it("reads percentages as 0 to 100, and unknown kinds as words", () => {
        expect([85.7, 80, 0].map(percentText)).toEqual(["85.7%", "80%", "0%"]);
        expect(["VIDEO", "TEXT", "LIVE_CLASS"].map(contentLabel)).toEqual([
            "Video",
            "Reading",
            "Live class",
        ]);
    });
});
