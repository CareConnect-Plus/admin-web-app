import { PLAN_FEATURES } from "@/features/plans/features";
import { planTitle } from "@/features/plans/planTitle";
import type { Plan, PlanInput } from "@/features/plans/types";
import { hoursText } from "@/features/tenants/tenantLabels";
import { formatNumber } from "@/lib/format";

/*
 * Checks that run just before a plan is changed (spec 0022). They are a safety
 * net: only the server can close the gap between the check and the save.
 */

const keysOf = (plan: PlanInput) => [...plan.features].sort().join();

/** Whether everything the plan form edits is still the same. */
export const samePlan = (a: PlanInput, b: PlanInput) =>
    a.name === b.name &&
    // The API may send an empty limit as null, or leave it out.
    (["visitHoursCap", "maxCarers", "maxPatients"] as const).every(
        limit => (a[limit] ?? null) === (b[limit] ?? null),
    ) &&
    keysOf(a) === keysOf(b);

/** A name to compare by: capitals and extra spaces do not count. */
const nameKey = (name: string) =>
    name.trim().replace(/\s+/g, " ").toLowerCase();

export const sameName = (a: string, b: string) => nameKey(a) === nameKey(b);

export const NAME_TAKEN = "Another plan already has this name";

/** Whether a plan other than `ownId` has this name, active or archived. */
export const nameTaken = (
    name: string,
    plans: readonly Plan[],
    ownId?: string,
) => plans.some(plan => plan.id !== ownId && sameName(plan.name, name));

const isKnown = (key: string) =>
    PLAN_FEATURES.some(feature => feature.key === key);

/**
 * What an edit sends: the form's values, with the feature keys the form has no
 * switch for taken from the plan as it is `now`.
 */
export const withUnknownKeys = (input: PlanInput, now: Plan): PlanInput => ({
    ...input,
    features: [
        ...input.features.filter(isKnown),
        ...now.features.filter(key => !isKnown(key)),
    ],
});

/** In the order of the form. */
const LIMITS = [
    { key: "visitHoursCap", label: "Visit duration cap", text: hoursText },
    { key: "maxCarers", label: "Maximum active carers", text: formatNumber },
    {
        key: "maxPatients",
        label: "Maximum active patients",
        text: formatNumber,
    },
] as const;

/**
 * One line for each thing `input` takes away from the plan as it is `now`:
 * lowered limits, then features switched off (AC-9).
 */
export function lossLines(now: Plan, input: PlanInput): string[] {
    const limits = LIMITS.flatMap(({ key, label, text }) => {
        const from = now[key] ?? null;
        const to = input[key];
        if (to === null || (from !== null && to >= from)) return [];
        return [
            `${label}: from ${from === null ? "no limit" : text(from)} to ${text(to)}`,
        ];
    });
    const features = PLAN_FEATURES.filter(
        ({ key }) =>
            now.features.includes(key) && !input.features.includes(key),
    ).map(({ label }) => `${label} is switched off`);
    return [...limits, ...features];
}

export const LAST_ACTIVE = "At least one plan must stay active";

/** True for the only active plan left, which cannot be archived. */
export const isLastActive = (plan: Plan, plans: readonly Plan[]) =>
    plan.status === "ACTIVE" &&
    plans.every(({ id, status }) => id === plan.id || status !== "ACTIVE");

/**
 * Why `plan` can no longer be archived or restored, as the plans are now. Null
 * while it still can.
 */
export function statusBlock(plan: Plan, now: readonly Plan[]): string | null {
    const latest = now.find(({ id }) => id === plan.id);
    if (!latest) return `${planTitle(plan.name)} no longer exists`;
    if (latest.status !== plan.status)
        return `${planTitle(plan.name)} is already ${latest.status === "ACTIVE" ? "active" : "archived"}`;
    return isLastActive(latest, now) ? LAST_ACTIVE : null;
}
