import { planTitle } from "@/features/plans/planTitle";
import type { Plan } from "@/features/plans/types";

/*
 * Checks that run just before a plan is changed (spec 0022). They are a safety
 * net: only the server can close the gap between the check and the save.
 */

const keysOf = (plan: Plan) => [...plan.features].sort().join();

/** Whether everything the plan form edits is still the same. */
export const samePlan = (a: Plan, b: Plan) =>
    a.name === b.name &&
    // The API may send an empty limit as null, or leave it out.
    (["visitHoursCap", "maxCarers", "maxPatients"] as const).every(
        limit => (a[limit] ?? null) === (b[limit] ?? null),
    ) &&
    keysOf(a) === keysOf(b);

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
