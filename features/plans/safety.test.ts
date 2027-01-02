import { describe, expect, it } from "vitest";

import { PLANS_STUB } from "@/features/plans/stubs/plans";
import type { Plan, PlanInput } from "@/features/plans/types";

import {
    isLastActive,
    lossLines,
    nameTaken,
    samePlan,
    statusBlock,
    withUnknownKeys,
} from "./safety";

// covers: spec 0022 AC-6, AC-9, AC-10, AC-12 and AC-15 (the rules on their own)

const PLAN: Plan = {
    ...PLANS_STUB[0],
    id: "one",
    name: "Growth Plus",
    visitHoursCap: 8,
    maxCarers: 800,
    maxPatients: 2000,
    features: ["EMAR", "TRAINING_LMS"],
};
const planWith = (changes: Partial<Plan>): Plan => ({ ...PLAN, ...changes });
const inputWith = (changes: Partial<PlanInput> = {}): PlanInput => ({
    name: PLAN.name,
    visitHoursCap: PLAN.visitHoursCap,
    maxCarers: PLAN.maxCarers,
    maxPatients: PLAN.maxPatients,
    features: PLAN.features,
    ...changes,
});

describe("lossLines (AC-9)", () => {
    it("lists limits first, then features, both in the order of the form", () => {
        expect(
            lossLines(
                planWith({
                    features: ["SUPPORT", "EMAR", "PATIENT_MANAGEMENT"],
                }),
                inputWith({
                    visitHoursCap: 6,
                    maxCarers: 799,
                    maxPatients: 1500,
                    features: [],
                }),
            ),
        ).toEqual([
            "Visit duration cap: from 8 hrs to 6 hrs",
            "Maximum active carers: from 800 to 799",
            "Maximum active patients: from 2,000 to 1,500",
            "Patient Management is switched off",
            "eMAR is switched off",
            "Support is switched off",
        ]);
    });

    it("counts going from no limit to a number, also when the API leaves the limit out", () => {
        const bare: Partial<Plan> = planWith({ maxCarers: null });
        delete bare.visitHoursCap;
        expect(
            lossLines(bare as Plan, inputWith({ visitHoursCap: 1 })),
        ).toEqual([
            "Visit duration cap: from no limit to 1 hr",
            "Maximum active carers: from no limit to 800",
        ]);
    });

    it.each<[string, Partial<PlanInput>]>([
        ["nothing changes", {}],
        ["a limit is raised", { maxCarers: 801 }],
        ["a limit is cleared", { maxPatients: null }],
        ["a feature is added", { features: [...PLAN.features, "SUPPORT"] }],
        ["only the name changes", { name: "Other" }],
    ])("lists nothing when %s", (_, changes) => {
        expect(lossLines(PLAN, inputWith(changes))).toEqual([]);
    });
});

describe("nameTaken (AC-10)", () => {
    it.each(["Growth Plus", " growth   PLUS ", "GROWTH\tPLUS"])(
        "finds %j on another plan, active or archived",
        name => {
            expect(nameTaken(name, [PLAN])).toBe(true);
            expect(nameTaken(name, [planWith({ status: "ARCHIVED" })])).toBe(
                true,
            );
        },
    );

    it("leaves out the plan being edited, but not another with its name", () => {
        expect(nameTaken("growth plus", [PLAN], "one")).toBe(false);
        expect(
            nameTaken("growth plus", [PLAN, planWith({ id: "two" })], "one"),
        ).toBe(true);
    });

    it("does not match a name that only starts the same, or an empty list", () => {
        expect(nameTaken("Growth", [PLAN])).toBe(false);
        expect(nameTaken("GrowthPlus", [PLAN])).toBe(false);
        expect(nameTaken("Growth Plus", [])).toBe(false);
    });
});

describe("withUnknownKeys (AC-15)", () => {
    it("takes the keys it does not know from the newest plan, and the rest from the form", () => {
        const now = planWith({ features: ["SUPPORT", "ADDED_LATER"] });
        const input = inputWith({ features: ["EMAR", "GONE_SINCE"] });
        expect(withUnknownKeys(input, now)).toEqual({
            ...input,
            features: ["EMAR", "ADDED_LATER"],
        });
    });
});

describe("samePlan (AC-12)", () => {
    it("ignores the order of features, and reads a limit left out as none", () => {
        const bare: Partial<Plan> = planWith({
            features: ["TRAINING_LMS", "EMAR"],
        });
        delete bare.maxCarers;
        expect(samePlan(bare as Plan, inputWith({ maxCarers: null }))).toBe(
            true,
        );
    });

    it("ignores what the form does not edit", () => {
        expect(
            samePlan(PLAN, planWith({ assignedTenants: 99, monthlyFee: 1 })),
        ).toBe(true);
    });

    it.each<Partial<PlanInput>>([
        { name: "Other" },
        { visitHoursCap: 9 },
        { maxCarers: null },
        { maxPatients: 1 },
        { features: ["EMAR"] },
    ])("sees the change in %j", changes => {
        expect(samePlan(PLAN, inputWith(changes))).toBe(false);
    });
});

describe("archiving and restoring (AC-6, AC-12)", () => {
    const other = planWith({ id: "two" });
    const archived = planWith({ status: "ARCHIVED" });

    it("knows the last active plan", () => {
        expect(isLastActive(PLAN, [PLAN])).toBe(true);
        expect(isLastActive(PLAN, [PLAN, other])).toBe(false);
        expect(isLastActive(archived, [archived])).toBe(false);
    });

    it("says why a plan can no longer be moved, or null while it can", () => {
        expect(statusBlock(PLAN, [PLAN, other])).toBeNull();
        expect(statusBlock(archived, [archived, other])).toBeNull();
        expect(statusBlock(PLAN, [PLAN])).toBe(
            "At least one plan must stay active",
        );
        expect(statusBlock(PLAN, [other])).toBe(
            "Growth Plus plan no longer exists",
        );
        expect(statusBlock(PLAN, [archived, other])).toBe(
            "Growth Plus plan is already archived",
        );
        expect(statusBlock(archived, [PLAN, other])).toBe(
            "Growth Plus plan is already active",
        );
    });
});
