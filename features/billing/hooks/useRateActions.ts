"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { billingApi } from "@/features/billing/api/billingApi";
import {
    billingMutations,
    billingQueries,
    refreshRates,
} from "@/features/billing/api/billingQueries";
import { alreadySaved, sameRate } from "@/features/billing/rates";
import type { PlanRate, RateDetail, RateInput } from "@/features/billing/types";
import { planTitle } from "@/features/plans/planTitle";
import type { Plan } from "@/features/plans/types";
import { useClash } from "@/hooks/useClash";
import { toApiClientError } from "@/lib/api/errors";
import { formatDate, toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { checkClash, decide, sendOnce, type SaveResult } from "@/lib/saving";

/** `reloaded`: the page now shows someone else's rate, and nothing was sent. */
export type RateSaveResult = SaveResult | "reloaded";

/** Prices are money, so any 5xx counts as a lost answer (spec 0010). */
const MONEY = { money: true };

function tellSaved(plan: Plan, input: RateInput, first: boolean) {
    const name = planTitle(plan.name);
    if (input.effectiveDate > toIsoDate(new Date()))
        notify.success(
            first ? "Billing rate scheduled" : "Rate change scheduled",
            `The ${first ? "" : "new "}rate for the ${name} takes effect on ${formatDate(input.effectiveDate)}.`,
        );
    else
        notify.success(
            first ? "Billing rate configured" : "Billing rate updated",
            `The ${first ? "" : "new "}rate for the ${name} is in effect.`,
        );
}

/**
 * Setting a plan's rate and cancelling the one that waits (spec 0025). Each
 * reads the rate again first, and none is sent twice after a lost answer.
 * Render `ClashDialog` with `clashDialog`.
 */
export function useRateActions() {
    const queryClient = useQueryClient();
    const clash = useClash();
    const configuring = useMutation(billingMutations.configure(queryClient));
    const cancelling = useMutation(
        billingMutations.cancelScheduled(queryClient),
    );
    const recheck = () => void refreshRates(queryClient);
    const show = (now: RateDetail, planId: string) => {
        queryClient.setQueryData(billingQueries.detail(planId).queryKey, now);
        recheck();
    };

    /** `opened` is the rate the form started from, null for a first rate. */
    const configure = async (
        plan: Plan,
        opened: PlanRate | null,
        input: RateInput,
    ): Promise<RateSaveResult> => {
        let reloaded = false;
        const newest = await checkClash({
            read: () => billingApi.detail(plan.id),
            found: now => {
                if (alreadySaved(now, input)) return "none";
                // Only one change can wait, so the server would refuse this.
                if (now.scheduled) return "reload";
                return sameRate(now.current, opened) ? "none" : "ask";
            },
            ask: clash.ask,
            reload: now => {
                reloaded = true;
                show(now, plan.id);
            },
        });
        if (!newest) return reloaded ? "reloaded" : "kept";

        const saved = () => tellSaved(plan, input, opened === null);
        if (alreadySaved(newest, input)) {
            await refreshRates(queryClient);
            saved();
            return "saved";
        }

        const send = async () => {
            try {
                await configuring.mutateAsync({ planId: plan.id, input });
            } catch (thrown) {
                // Someone scheduled a change between our read and our save.
                if (toApiClientError(thrown).status === 409) recheck();
                throw thrown;
            }
        };
        const result = await sendOnce(send, recheck, MONEY);
        if (result === "saved") saved();
        return result;
    };

    /**
     * Cancels the waiting rate the admin was asked about, and no other. For a
     * `ConfirmDialog`: rejects when it should stay open to try again.
     */
    const cancelScheduled = async (plan: Plan, asked: PlanRate) => {
        let overtaken = false;
        let current: PlanRate | null = null;
        const result = await decide({
            ...MONEY,
            read: () => billingApi.detail(plan.id),
            takenBy: now => {
                current = now.current;
                if (!now.scheduled) return "This rate is no longer waiting";
                return sameRate(now.scheduled, asked)
                    ? null
                    : "Someone else changed the scheduled rate";
            },
            title: reason => reason,
            show: async now => {
                overtaken = true;
                show(now, plan.id);
            },
            send: () => cancelling.mutateAsync(plan.id),
            recheck,
        });
        if (overtaken) return; // Told already, and the page shows why.
        if (result !== "saved") {
            if (typeof result === "object") notify.error(result.refused);
            throw new Error("Nothing was saved");
        }
        const name = planTitle(plan.name);
        notify.success(
            "Scheduled rate change cancelled",
            current
                ? `The ${name} stays on its current rate.`
                : `The ${name} has no billing rate.`,
        );
    };

    return { configure, cancelScheduled, clashDialog: clash.dialog };
}
