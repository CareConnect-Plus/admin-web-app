/*
 * Placeholder deduction sets, one per staff type. Each set is applied in
 * order: the first rule takes its share of gross earnings, each later rule a
 * share of what remains. No endpoint serves these yet, so every value is a
 * stub (spec 0010).
 */

import {
    STAFF_PEOPLE,
    type StaffPerson,
} from "@/features/finance/stubs/people";

export type DeductionStatus = "ACTIVE" | "ARCHIVED" | "SCHEDULED" | "DRAFT";

export type DeductionRule = {
    name: string;
    /** Percent, such as 5 for 5%. */
    percent: number;
};

export type DeductionSet = {
    id: string;
    staffType: string;
    rules: DeductionRule[];
    lastModifiedBy: StaffPerson;
    effectiveFrom: string;
    status: DeductionStatus;
    notes: string;
    updatedAt: string;
    /** Newest first: what changed, when and by whom. */
    history: { at: string; change: string; by: string }[];
};

type Seed = [
    staffType: string,
    rules: DeductionRule[],
    by: number,
    effective: string,
    status: DeductionStatus,
];

const fee = (percent: number): DeductionRule => ({
    name: "Platform Fee",
    percent,
});
const levy = (percent: number): DeductionRule => ({
    name: "Admin Levy",
    percent,
});

const SEEDS: Seed[] = [
    ["Junior Carer", [fee(12), levy(3)], 0, "2026-11-27", "ACTIVE"], // STUB:
    ["Specialist Nurse", [fee(10), levy(25)], 1, "2026-11-25", "ACTIVE"], // STUB:
    ["Senior Carer", [fee(10), levy(5)], 2, "2026-11-11", "ARCHIVED"], // STUB:
    ["Registered Nurse", [fee(8), levy(2)], 3, "2026-10-28", "ACTIVE"], // STUB:
    ["Senior Carer", [fee(10), levy(4)], 4, "2027-01-26", "SCHEDULED"], // STUB:
    ["Care Assistant", [fee(9), levy(3)], 0, "2027-02-01", "DRAFT"], // STUB:
];

export const DEDUCTIONS_STUB: DeductionSet[] = SEEDS.map(
    ([staffType, rules, by, effective, status], index) => ({
        id: `ded-${index + 1}`,
        staffType,
        rules,
        lastModifiedBy: STAFF_PEOPLE[by],
        effectiveFrom: `${effective}T00:00:00+01:00`,
        status,
        notes: "Agreed in the 2026 rate review.", // STUB:
        updatedAt: `${effective}T09:30:00+01:00`,
        history: [
            {
                at: `${effective}T09:30:00+01:00`,
                change: `${rules[rules.length - 1].name} changed from ${Math.max(rules[rules.length - 1].percent - 2, 1)}% to ${rules[rules.length - 1].percent}%`, // STUB:
                by: STAFF_PEOPLE[by].name,
            },
            {
                at: `${effective.slice(0, 8)}01T08:15:00+01:00`,
                change: `Created with ${rules.map(r => `${r.name} (${r.percent}%)`).join(" · ")}`, // STUB:
                by: STAFF_PEOPLE[by].name,
            },
        ],
    }),
);

export function findDeductionSet(id: string) {
    return DEDUCTIONS_STUB.find(set => set.id === id) ?? null;
}

/** "Platform Fee (12%) · Admin Levy (3%)" */
export function describeRules(rules: readonly DeductionRule[]) {
    return rules.map(rule => `${rule.name} (${rule.percent}%)`).join(" · ");
}

export type AppliedDeduction = DeductionRule & {
    /** What the rule's percent was taken from. */
    base: number;
    amount: number;
};

/**
 * Applies the rules in order: each takes its percent of what is left after
 * the ones before it. Amounts are rounded to kobo.
 */
export function applyDeductions(
    gross: number,
    rules: readonly DeductionRule[],
) {
    let remaining = gross;
    const applied: AppliedDeduction[] = rules.map(rule => {
        const amount = Math.round(remaining * rule.percent) / 100;
        const base = remaining;
        remaining = Math.round((remaining - amount) * 100) / 100;
        return { ...rule, base, amount };
    });
    return { applied, net: remaining };
}
