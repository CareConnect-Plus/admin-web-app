import type { PlanRate, RateDetail, RateInput } from "@/features/billing/types";
import { formatPrice } from "@/lib/format";

/** What a rate charges, in the order of the form. */
export const FEES = [
    { key: "monthlyFee", label: "Monthly fee" },
    { key: "annualFee", label: "Annual fee" },
    { key: "overagePerPatient", label: "Overage per patient" },
    { key: "overagePerCarer", label: "Overage per carer" },
] as const;

type Figures = PlanRate | RateInput;

/** An empty figure, which old rates may have, is not ₦0. */
export const samePrices = (a: Figures, b: Figures) =>
    FEES.every(({ key }) => (a[key] ?? null) === (b[key] ?? null));

const sameFigures = (a: Figures, b: Figures) =>
    samePrices(a, b) && (a.effectiveDate ?? null) === (b.effectiveDate ?? null);

/** Whether two reads show the same version of a rate, or both show none. */
export const sameRate = (a: PlanRate | null, b: PlanRate | null) =>
    a === null || b === null ? a === b : a.id === b.id && sameFigures(a, b);

/** An earlier save of `input` went through, though its answer was lost. */
export const alreadySaved = (now: RateDetail, input: RateInput) =>
    [now.current, now.scheduled].some(
        rate => rate !== null && sameFigures(rate, input),
    );

/** Whether a change that was waiting has started, and may be replaced since. */
export const hasStarted = (now: RateDetail, asked: PlanRate) =>
    [now.current, ...now.history].some(
        rate =>
            rate !== null &&
            rate.status !== "SCHEDULED" &&
            (rate.id === asked.id || sameFigures(rate, asked)),
    );

/** One line for each figure `input` changes, or for all of a first rate. */
export function priceLines(now: PlanRate | null, input: RateInput): string[] {
    if (!now)
        return FEES.map(
            ({ key, label }) => `${label}: ${formatPrice(input[key])}`,
        );
    return FEES.filter(({ key }) => now[key] !== input[key]).map(
        ({ key, label }) => {
            const from = now[key];
            return `${label}: from ${from == null ? "not set" : formatPrice(from)} to ${formatPrice(input[key])}`;
        },
    );
}

/**
 * Twelve monthly fees when the annual fee is more than that, else null. Counted
 * in whole kobo, where fractions cannot make equal amounts look different.
 */
export function overTwelveMonths(monthly: number, annual: number) {
    const year = Math.round(monthly * 100) * 12;
    return Math.round(annual * 100) > year ? year / 100 : null;
}

export const PAST_DATE = "Choose today or a later date";
export const SAME_PRICES = "This plan already has these prices";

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
