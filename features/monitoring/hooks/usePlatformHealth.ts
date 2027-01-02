"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { monitoringQueries } from "@/features/monitoring/api/monitoringQueries";
import type {
    HealthReport,
    MonitoringThresholds,
} from "@/features/monitoring/types";
import { isAccessDenied } from "@/lib/api/errors";

/** Figures older than this never show. */
const OLD_AFTER_MS = 2 * 60_000;
const CHECK_EVERY_MS = 1000;

/** What the page shows (spec 0024, Page states), in the order it is checked. */
export type HealthView =
    | { state: "denied" | "disconnected" | "loading" | "setup" }
    | {
          state: "figures";
          health: HealthReport;
          limits: MonitoringThresholds;
          updatedAt: number;
      };

/** The live report, read every minute, and the page state it gives. */
export function usePlatformHealth() {
    const { data, error, dataUpdatedAt, errorUpdatedAt, refetch } = useQuery(
        monitoringQueries.health(),
    );
    const isOld = useIsOld(dataUpdatedAt);

    return {
        view: viewOf(),
        /** What the limits form starts from. */
        thresholds: data?.thresholds ?? null,
        /** Reads at once, or waits for the read already running. */
        retry: async () =>
            (await refetch({ cancelRefetch: false })).status === "success",
    };

    function viewOf(): HealthView {
        if (isAccessDenied(error)) return { state: "denied" };
        // A new try clears `error` when there never was data, so go by the times.
        if (errorUpdatedAt > dataUpdatedAt) return { state: "disconnected" };
        if (!data || isOld) return { state: "loading" };
        if (!data.configured || !data.thresholds) return { state: "setup" };
        return {
            state: "figures",
            health: data,
            limits: data.thresholds,
            updatedAt: dataUpdatedAt,
        };
    }
}

function onClock(onChange: () => void) {
    const id = setInterval(onChange, CHECK_EVERY_MS);
    // A hidden tab's clock runs slow, so look again on coming back.
    document.addEventListener("visibilitychange", onChange);
    return () => {
        clearInterval(id);
        document.removeEventListener("visibilitychange", onChange);
    };
}

/** True once the last good read is too old to show. Renders only on a change. */
const useIsOld = (updatedAt: number) =>
    React.useSyncExternalStore(
        onClock,
        () => Date.now() - updatedAt > OLD_AFTER_MS,
        () => false,
    );
