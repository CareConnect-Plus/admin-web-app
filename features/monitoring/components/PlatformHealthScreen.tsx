"use client";

import * as React from "react";

import { DisabledReason } from "@/components/patterns/disabled-reason";
import { PageHeader } from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import { ResetIcon } from "@/features/audit/icons";
import { ChartUpSolidIcon } from "@/features/metrics/icons";
import { BlePanel } from "@/features/monitoring/components/BlePanel";
import { DatabasePanel } from "@/features/monitoring/components/DatabasePanel";
import {
    ErrorRatePanel,
    ResponseTimePanel,
} from "@/features/monitoring/components/HealthCharts";
import { HealthFigures } from "@/features/monitoring/components/HealthFigures";
import { JobQueuesPanel } from "@/features/monitoring/components/JobQueuesPanel";
import { ThresholdsDialog } from "@/features/monitoring/components/ThresholdsDialog";
import {
    CRITICAL_STUB,
    HEALTHY_STUB,
} from "@/features/monitoring/stubs/health";
import type { PlatformHealth } from "@/features/monitoring/types";
import { Can } from "@/features/permissions/components/Can";
import { SettingsIcon } from "@/features/shell/icons";
import { notify } from "@/lib/notify";

/** The Figma's full height card around a single message. */
const STATE_CARD =
    "border-border bg-card flex min-h-188.5 flex-col items-center justify-center rounded-xl border";
/** 326px of text, as drawn. */
const STATE_WIDTH = "min-h-0 max-w-93.5";

/**
 * Platform Health for Super Admins (spec 0024). UI only. Figma nodes
 * 4604:121388 (not set up), 4604:121414 (unavailable), 4604:121128 (healthy)
 * and 4604:120868 (past its limits).
 */
export function PlatformHealthScreen({
    // STUB: becomes the monitoring query, with its loading state.
    initialHealth = CRITICAL_STUB,
}: {
    /** The health to open on, or null when the feed cannot be reached. */
    initialHealth?: PlatformHealth | null;
}) {
    const [health, setHealth] = React.useState(initialHealth);
    const [configuring, setConfiguring] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const configure = (
        <Button
            size="lg"
            className="gap-2 text-base font-semibold"
            onClick={() => setConfiguring(true)}
        >
            <SettingsIcon data-icon="inline-start" className="size-6" />
            Configure Threshold
        </Button>
    );

    const retryFailed = () => {
        // STUB: becomes the retry endpoint, which the contract does not have yet.
        setHealth(
            current =>
                current && {
                    ...current,
                    queues: current.queues.map(queue => ({
                        ...queue,
                        pending: queue.pending + queue.failed,
                        failed: 0,
                    })),
                },
        );
        notify.success("Failed jobs queued again");
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Platform Health"
                titleRef={titleRef}
                description={
                    <span className="block text-base leading-[normal]">
                        Real-time infrastructure and service monitoring across
                        the CareConnect platform
                    </span>
                }
                actions={
                    <Can permission="PLATFORM_MONITORING.configure">
                        {health ? (
                            configure
                        ) : (
                            <DisabledReason reason="Health data is unavailable">
                                {configure}
                            </DisabledReason>
                        )}
                    </Can>
                }
                className="[&>div]:items-center"
            />

            {health === null ? (
                <div role="alert" className={STATE_CARD}>
                    <EmptyState
                        size="panel"
                        icon={ChartUpSolidIcon}
                        title="Health data unavailable"
                        text="Unable to reach the live platform telemetry feed. Showing a disconnected state rather than stale metrics so you never act on outdated data."
                        className={STATE_WIDTH}
                        action={
                            <Button
                                variant="secondary"
                                size="lg"
                                className="gap-2 px-3 font-semibold"
                                onClick={() => {
                                    // STUB: becomes the query's refetch.
                                    setHealth(HEALTHY_STUB);
                                    titleRef.current?.focus();
                                }}
                            >
                                <ResetIcon
                                    data-icon="inline-start"
                                    className="size-5"
                                />
                                Retry now
                            </Button>
                        }
                    />
                </div>
            ) : health.thresholds === null ? (
                <div className={STATE_CARD}>
                    <EmptyState
                        size="panel"
                        icon={ChartUpSolidIcon}
                        title="Platform monitoring is not set up yet"
                        text="Platform health metrics will appear here once monitoring services are connected and data collection begins."
                        className={STATE_WIDTH}
                        action={
                            <Can permission="PLATFORM_MONITORING.configure">
                                <Button
                                    variant="secondary"
                                    size="lg"
                                    className="-mt-1 gap-2 px-3 font-semibold"
                                    onClick={() => setConfiguring(true)}
                                >
                                    <SettingsIcon
                                        data-icon="inline-start"
                                        className="size-5"
                                    />
                                    Configure Threshold
                                </Button>
                            </Can>
                        }
                    />
                </div>
            ) : (
                <>
                    <HealthFigures health={health} />
                    <div className="grid gap-6 xl:grid-cols-2">
                        <ResponseTimePanel
                            series={health.series}
                            p95ResponseMs={health.p95ResponseMs}
                            maxResponseMs={health.thresholds.maxResponseMs}
                        />
                        <ErrorRatePanel
                            series={health.series}
                            errorRatePercent={health.errorRatePercent}
                            maxErrorRatePercent={
                                health.thresholds.maxErrorRatePercent
                            }
                        />
                        <DatabasePanel
                            usePercent={health.databaseUsePercent}
                            databases={health.databases}
                        />
                        <BlePanel
                            ble={health.ble}
                            sync={health.bleSync}
                            minSyncPercent={health.thresholds.minBleSyncPercent}
                        />
                        <div className="min-w-0 xl:col-span-2">
                            <JobQueuesPanel
                                queues={health.queues}
                                maxFailedJobs={health.thresholds.maxFailedJobs}
                                onRetryFailed={retryFailed}
                            />
                        </div>
                    </div>
                </>
            )}

            <ThresholdsDialog
                open={configuring}
                onOpenChange={setConfiguring}
                thresholds={health?.thresholds ?? null}
                returnFocusTo={titleRef}
                onSave={async thresholds => {
                    // STUB: becomes the thresholds endpoint.
                    setHealth(
                        current =>
                            current && {
                                ...current,
                                configured: true,
                                thresholds,
                            },
                    );
                    notify.success("Thresholds saved");
                }}
            />
        </div>
    );
}
