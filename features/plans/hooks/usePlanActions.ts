"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { plansApi } from "@/features/plans/api/plansApi";
import {
    plansMutations,
    plansQueries,
    refreshPlans,
} from "@/features/plans/api/plansQueries";
import { planTitle } from "@/features/plans/planTitle";
import { samePlan, statusBlock } from "@/features/plans/safety";
import type { Plan, PlanInput } from "@/features/plans/types";
import { useClash } from "@/hooks/useClash";
import { notify } from "@/lib/notify";
import { checkClash, decide, sendOnce, type SaveResult } from "@/lib/saving";

/**
 * Creating, editing, archiving and restoring a plan (spec 0022). Every change
 * to a saved plan reads it again first, and none is sent twice after a lost
 * answer. Render `ClashDialog` with `clashDialog`.
 */
export function usePlanActions() {
    const queryClient = useQueryClient();
    const clash = useClash();
    const creating = useMutation(plansMutations.create(queryClient));
    const updating = useMutation(plansMutations.update(queryClient));
    const moving = useMutation(plansMutations.setStatus(queryClient));
    const recheck = () => void refreshPlans(queryClient);

    const create = async (input: PlanInput): Promise<SaveResult> => {
        const result = await sendOnce(
            () => creating.mutateAsync(input),
            recheck,
        );
        if (result === "saved")
            notify.success(
                "Plan created",
                `${planTitle(input.name)} can now be assigned to organisations.`,
            );
        return result;
    };

    /** `onReload` starts the form again from the newest plan. */
    const update = async (
        opened: Plan,
        input: PlanInput,
        onReload: (now: Plan) => void,
    ): Promise<SaveResult> => {
        const newest = await checkClash({
            read: () => plansApi.detail(opened.id),
            found: now => (samePlan(now, opened) ? "none" : "ask"),
            ask: clash.ask,
            reload: now => {
                recheck();
                onReload(now);
            },
        });
        if (!newest) return "kept";
        const result = await sendOnce(
            () => updating.mutateAsync({ id: opened.id, input }),
            recheck,
        );
        if (result === "saved")
            notify.success(
                "Plan updated",
                `${planTitle(input.name)} is up to date.`,
            );
        return result;
    };

    /**
     * Archives an active plan, or restores an archived one. For a
     * `ConfirmDialog`: rejects when it should stay open to try again.
     */
    const toggleStatus = async (plan: Plan) => {
        const status = plan.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE";
        let overtaken = false;
        const result = await decide({
            // The whole list, since the last active plan must stay active.
            read: () => plansApi.list(),
            takenBy: now => statusBlock(plan, now),
            title: reason => reason,
            show: async now => {
                overtaken = true;
                queryClient.setQueryData(plansQueries.list().queryKey, now);
                recheck();
            },
            send: () => moving.mutateAsync({ id: plan.id, status }),
            recheck,
        });
        if (overtaken) return; // Told already, and the page shows why.
        if (result !== "saved") {
            if (typeof result === "object") notify.error(result.refused);
            throw new Error("Nothing was saved");
        }
        notify.success(
            status === "ARCHIVED" ? "Plan archived" : "Plan restored",
            `${planTitle(plan.name)} is now ${status === "ARCHIVED" ? "archived" : "active"}.`,
        );
    };

    return { create, update, toggleStatus, clashDialog: clash.dialog };
}
