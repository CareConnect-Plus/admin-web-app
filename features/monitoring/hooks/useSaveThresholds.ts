"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { monitoringApi } from "@/features/monitoring/api/monitoringApi";
import {
    monitoringMutations,
    monitoringQueries,
    refreshHealth,
} from "@/features/monitoring/api/monitoringQueries";
import type {
    MonitoringThresholds,
    MonitoringThresholdsInput,
} from "@/features/monitoring/types";
import { useClash } from "@/hooks/useClash";
import { notify } from "@/lib/notify";
import { checkClash, sendOnce, type SaveResult } from "@/lib/saving";

const sameLimits = (
    a: MonitoringThresholds | null,
    b: MonitoringThresholds | null,
) =>
    a === b ||
    (a !== null &&
        b !== null &&
        a.maxResponseMs === b.maxResponseMs &&
        a.minUptimePercent === b.minUptimePercent &&
        a.maxFailedJobs === b.maxFailedJobs &&
        a.maxErrorRatePercent === b.maxErrorRatePercent &&
        a.minBleSyncPercent === b.minBleSyncPercent);

/**
 * Saves the limits after reading them again (spec 0024 AC-13). `opened` is a
 * copy from when the form opened, so a refresh never changes the form. Render
 * `ClashDialog` with `clashDialog`.
 */
export function useSaveThresholds(saved: MonitoringThresholds | null) {
    const queryClient = useQueryClient();
    const clash = useClash();
    const saving = useMutation(monitoringMutations.saveThresholds(queryClient));
    const [opened, setOpened] = React.useState(saved);

    const save = async (
        input: MonitoringThresholdsInput,
    ): Promise<SaveResult> => {
        const { queryKey } = monitoringQueries.health();
        /** An earlier save went through, though its answer was lost. */
        const alreadySaved = (now: MonitoringThresholds | null) =>
            sameLimits(now, input);

        const newest = await checkClash({
            read: () => monitoringApi.health(),
            found: ({ thresholds }) =>
                alreadySaved(thresholds) || sameLimits(thresholds, opened)
                    ? "none"
                    : "ask",
            ask: clash.ask,
            reload: now => {
                queryClient.setQueryData(queryKey, now);
                setOpened(now.thresholds);
            },
        });
        if (!newest) return "kept";

        let result: SaveResult = "saved";
        if (alreadySaved(newest.thresholds))
            queryClient.setQueryData(queryKey, newest);
        else
            result = await sendOnce(
                () => saving.mutateAsync(input),
                () => void refreshHealth(queryClient),
            );
        if (result === "saved") notify.success("Thresholds saved");
        return result;
    };

    return { opened, save, clashDialog: clash.dialog };
}
