import type { PlanRate, RateDetail, RateInput } from "@/features/billing/types";

/** What a rate charges and from when. */
const FIGURES = [
    "monthlyFee",
    "annualFee",
    "overagePerPatient",
    "overagePerCarer",
    "effectiveDate",
] as const;

const sameFigures = (a: PlanRate | RateInput, b: PlanRate | RateInput) =>
    FIGURES.every(key => (a[key] ?? null) === (b[key] ?? null));

/** Whether two reads show the same version of a rate, or both show none. */
export const sameRate = (a: PlanRate | null, b: PlanRate | null) =>
    a === null || b === null ? a === b : a.id === b.id && sameFigures(a, b);

/** An earlier save of `input` went through, though its answer was lost. */
export const alreadySaved = (now: RateDetail, input: RateInput) =>
    [now.current, now.scheduled].some(
        rate => rate !== null && sameFigures(rate, input),
    );

/** One rate for each plan: the one in effect, else its first one, waiting. */
export function onePerPlan({
    active,
    scheduled,
}: {
    active: readonly PlanRate[];
    scheduled: readonly PlanRate[];
}): PlanRate[] {
    const inEffect = new Set(active.map(rate => rate.planId));
    return [...active, ...scheduled.filter(r => !inEffect.has(r.planId))];
}

/** The contract gives the history no order. Newest first, by date then save. */
export const newestFirst = (history: readonly PlanRate[]) =>
    history.toSorted(
        (a, b) =>
            (b.effectiveDate ?? "").localeCompare(a.effectiveDate ?? "") ||
            (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""),
    );

/** "Enterprise" reads as "Enterprise Plan" in a heading. */
export const planHeading = (name: string) =>
    /\bplan$/i.test(name) ? name : `${name} Plan`;
