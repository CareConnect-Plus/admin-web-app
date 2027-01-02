"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { billingApi } from "@/features/billing/api/billingApi";
import {
    billingMutations,
    refreshRates,
    showRate,
} from "@/features/billing/api/billingQueries";
import { useStartToday } from "@/features/billing/components/StartTodayDialog";
import {
    alreadySaved,
    hasStarted,
    PAST_DATE,
    priceLines,
    SAME_PRICES,
    samePrices,
    sameRate,
} from "@/features/billing/rates";
import type { PlanRate, RateDetail, RateInput } from "@/features/billing/types";
import { planTitle } from "@/features/plans/planTitle";
import type { Plan } from "@/features/plans/types";
import { readFresh, useClash } from "@/hooks/useClash";
import { toApiClientError } from "@/lib/api/errors";
import { formatDate, toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { checkClash, sendOnce, type SaveResult } from "@/lib/saving";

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
 * Render `ClashDialog` with `clashDialog`, and `StartTodayDialog` with
 * `startDialog`.
 */
export function useRateActions() {
    const queryClient = useQueryClient();
    const clash = useClash();
    const startToday = useStartToday();
    const configuring = useMutation(billingMutations.configure(queryClient));
    const cancelling = useMutation(
        billingMutations.cancelScheduled(queryClient),
    );
    const recheck = () => void refreshRates(queryClient);
    const show = (now: RateDetail, planId: string) =>
        showRate(queryClient, planId, now);

    /**
     * `opened` is the rate the form started from, null for a first rate.
     * `onRead` gets the current rate of each fresh read.
     */
    const configure = async (
        plan: Plan,
        opened: PlanRate | null,
        input: RateInput,
        onRead: (current: PlanRate | null) => void,
    ): Promise<RateSaveResult> => {
        // The rate the admin knows about, which moves on as they answer.
        let known = opened;
        let confirmed = false;
        // Once more after "Start today": that question can stay open for long.
        for (;;) {
            let reloaded = false;
            const before = known;
            const newest = await checkClash({
                read: async () => {
                    const now = await billingApi.detail(plan.id);
                    onRead(now.current);
                    return now;
                },
                found: now => {
                    if (alreadySaved(now, input)) return "none";
                    // Only one change can wait, so the server would refuse this.
                    if (now.scheduled) return "reload";
                    // Refused below, whoever set them.
                    if (now.current && samePrices(now.current, input))
                        return "none";
                    return sameRate(now.current, before) ? "none" : "ask";
                },
                ask: clash.ask,
                reload: now => {
                    reloaded = true;
                    void show(now, plan.id);
                },
            });
            if (!newest) return reloaded ? "reloaded" : "kept";

            if (alreadySaved(newest, input)) {
                await show(newest, plan.id);
                tellSaved(plan, input, opened === null);
                return "saved";
            }
            const { current } = newest;
            if (current && samePrices(current, input)) {
                recheck();
                return { refused: SAME_PRICES };
            }

            if (!sameRate(current, known)) confirmed = false;
            known = current;
            const today = toIsoDate(new Date());
            if (input.effectiveDate < today) return { refused: PAST_DATE };
            const tenants = newest.plan.assignedTenants;
            if (confirmed || input.effectiveDate > today || tenants === 0)
                break;
            confirmed = await startToday.ask({
                tenants,
                first: current === null,
                lines: priceLines(current, input),
            });
            if (!confirmed) return "kept";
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
        if (result === "saved") tellSaved(plan, input, known === null);
        return result;
    };

    /**
     * Cancels the waiting rate the admin was asked about, and no other. One
     * that is gone counts as cancelled: an earlier cancel may have gone through
     * with its answer lost. For a `ConfirmDialog`: rejects when it should stay
     * open to try again.
     */
    const cancelScheduled = async (plan: Plan, asked: PlanRate) => {
        const read = () => billingApi.detail(plan.id);
        const isGone = (now: RateDetail) =>
            !now.scheduled && !hasStarted(now, asked);
        const overtaken = async (now: RateDetail) => {
            if (sameRate(now.scheduled, asked)) return false;
            await show(now, plan.id);
            notify.warning(
                hasStarted(now, asked)
                    ? "This rate has already started"
                    : "Someone else changed the scheduled rate",
                "Nothing was cancelled. The page now shows the newest rate.",
            );
            return true;
        };
        const cancelled = (now: RateDetail) => {
            const name = planTitle(plan.name);
            notify.success(
                "Scheduled rate change cancelled",
                now.current
                    ? `The ${name} stays on its current rate.`
                    : `The ${name} has no billing rate.`,
            );
        };

        const now = await readFresh(read);
        if (!now) throw new Error("Nothing was cancelled");
        if (isGone(now)) {
            await show(now, plan.id);
            cancelled(now);
            return;
        }
        if (await overtaken(now)) return;

        let told = false;
        const send = async () => {
            try {
                await cancelling.mutateAsync(plan.id);
            } catch (thrown) {
                const { status } = toApiClientError(thrown);
                // Refused, so it may have changed between our read and this.
                if (status === null || status >= 500) throw thrown;
                const latest = await read().catch(() => null);
                if (latest && isGone(latest)) {
                    await show(latest, plan.id);
                    return;
                }
                told = latest !== null && (await overtaken(latest));
                if (told) return;
                recheck();
                throw thrown;
            }
        };
        const result = await sendOnce(send, recheck, MONEY);
        if (told) return;
        if (result !== "saved") {
            if (typeof result === "object") notify.error(result.refused);
            throw new Error("Nothing was cancelled");
        }
        cancelled(now);
    };

    return {
        configure,
        cancelScheduled,
        clashDialog: clash.dialog,
        startDialog: startToday.dialog,
    };
}
