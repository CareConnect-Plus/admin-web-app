"use client";

import * as React from "react";

import { DisabledReason } from "@/components/patterns/disabled-reason";
import { PageHeader } from "@/components/patterns/page";
import { AccessDeniedState, EmptyState } from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ResetIcon } from "@/features/audit/icons";
import { ChartUpSolidIcon } from "@/features/metrics/icons";
import { BlePanel } from "@/features/monitoring/components/BlePanel";
import { DatabasePanel } from "@/features/monitoring/components/DatabasePanel";
import {
    ErrorRatePanel,
    ResponseTimePanel,
} from "@/features/monitoring/components/HealthCharts";
import { HealthFigures } from "@/features/monitoring/components/HealthFigures";
import { ThresholdsDialog } from "@/features/monitoring/components/ThresholdsDialog";
import {
    usePlatformHealth,
    type HealthView,
} from "@/features/monitoring/hooks/usePlatformHealth";
import type {
    HealthReport,
    MonitoringThresholds,
} from "@/features/monitoring/types";
import { Can } from "@/features/permissions/components/Can";
import { useCan } from "@/features/permissions/hooks/useCan";
import { SettingsIcon } from "@/features/shell/icons";
import { formatDateTime, formatTime } from "@/lib/format";

/** The Figma's full height card around a single message. */
const STATE_CARD =
    "border-border bg-card flex min-h-188.5 flex-col items-center justify-center rounded-xl border";
/** 326px of text, as drawn. */
const STATE_WIDTH = "min-h-0 max-w-93.5";

/** Why the limits cannot be changed right now. */
const BLOCKED: Partial<Record<HealthView["state"], string>> = {
    disconnected: "Health data is unavailable",
    loading: "Health data is loading",
};

/**
 * Platform Health for Super Admins (spec 0024). Figma nodes 4604:121388 (not
 * set up), 4604:121414 (unavailable), 4604:121128 (healthy) and 4604:120868
 * (past its limits), without the parts the API does not send.
 */
export function PlatformHealthScreen() {
    const { view, thresholds, retry } = usePlatformHealth();
    const [configuring, setConfiguring] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    if (view.state === "denied")
        return (
            <div className="flex flex-col gap-8">
                <HealthHeader />
                <div className={STATE_CARD}>
                    <AccessDeniedState />
                </div>
            </div>
        );

    const blocked = BLOCKED[view.state];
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

    return (
        <div className="flex flex-col gap-8">
            <HealthHeader
                titleRef={titleRef}
                readings={view.state === "figures" && <Readings {...view} />}
                actions={
                    <Can permission="PLATFORM_MONITORING.configure">
                        {blocked ? (
                            <DisabledReason reason={blocked}>
                                {configure}
                            </DisabledReason>
                        ) : (
                            configure
                        )}
                    </Can>
                }
            />

            {view.state === "disconnected" && (
                <Disconnected
                    onRetry={async () => {
                        // The button goes away with this state.
                        if (await retry()) titleRef.current?.focus();
                    }}
                />
            )}
            {view.state === "loading" && <LoadingFigures />}
            {view.state === "setup" && (
                <NotSetUp onConfigure={() => setConfiguring(true)} />
            )}
            {view.state === "figures" && (
                <HealthReportPanels health={view.health} limits={view.limits} />
            )}

            <ThresholdsDialog
                open={configuring}
                onOpenChange={setConfiguring}
                thresholds={thresholds}
                returnFocusTo={titleRef}
            />
        </div>
    );
}

function HealthHeader({
    titleRef,
    readings,
    actions,
}: {
    titleRef?: React.RefObject<HTMLHeadingElement | null>;
    readings?: React.ReactNode;
    actions?: React.ReactNode;
}) {
    return (
        <PageHeader
            title="Platform Health"
            titleRef={titleRef}
            description={
                <>
                    <span className="block text-base leading-[normal]">
                        Real-time infrastructure and service monitoring across
                        the CareConnect platform
                    </span>
                    {readings}
                </>
            }
            actions={actions}
            className="[&>div]:items-center"
        />
    );
}

/** "Updated 14:05 · Measured since 2 Jan 2027, 09:10", in Lagos time. */
function Readings({
    updatedAt,
    health: { measuredSince },
}: {
    updatedAt: number;
    health: HealthReport;
}) {
    return (
        <span className="mt-1 block text-sm leading-[normal]">
            Updated {formatTime(new Date(updatedAt))}
            {measuredSince &&
                ` · Measured since ${formatDateTime(measuredSince)}`}
        </span>
    );
}

function HealthReportPanels({
    health,
    limits,
}: {
    health: HealthReport;
    limits: MonitoringThresholds;
}) {
    return (
        <>
            <HealthFigures health={health} limits={limits} />
            <div className="grid gap-6 xl:grid-cols-2">
                <ResponseTimePanel
                    series={health.series}
                    averageResponseMs={health.averageResponseMs}
                    maxResponseMs={limits.maxResponseMs}
                />
                <ErrorRatePanel
                    series={health.series}
                    errorRatePercent={health.errorRatePercent}
                    maxErrorRatePercent={limits.maxErrorRatePercent}
                />
                <DatabasePanel pool={health.database} />
                <BlePanel
                    sync={health.bleSync}
                    minSyncPercent={limits.minBleSyncPercent}
                />
            </div>
        </>
    );
}

/** Stays while the page keeps trying, so old figures never show. */
function Disconnected({ onRetry }: { onRetry: () => Promise<void> }) {
    const [retrying, setRetrying] = React.useState(false);
    return (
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
                        loading={retrying}
                        onClick={async () => {
                            setRetrying(true);
                            await onRetry();
                            setRetrying(false);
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
    );
}

function NotSetUp({ onConfigure }: { onConfigure: () => void }) {
    const canConfigure = useCan("PLATFORM_MONITORING.configure");
    return (
        <div className={STATE_CARD}>
            <EmptyState
                size="panel"
                icon={ChartUpSolidIcon}
                title="Set the limits to start monitoring"
                text={`Platform health figures appear here once the limits are saved.${canConfigure ? "" : " Ask an admin who can configure monitoring."}`}
                className={STATE_WIDTH}
                action={
                    canConfigure && (
                        <Button
                            variant="secondary"
                            size="lg"
                            className="-mt-1 gap-2 px-3 font-semibold"
                            onClick={onConfigure}
                        >
                            <SettingsIcon
                                data-icon="inline-start"
                                className="size-5"
                            />
                            Configure Threshold
                        </Button>
                    )
                }
            />
        </div>
    );
}

function LoadingFigures() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span role="status" className="sr-only">
                Loading platform health
            </span>
            <div className="grid grid-cols-2 gap-6 xl:grid-cols-4">
                {[1, 2, 3, 4].map(card => (
                    <Skeleton key={card} className="h-26 w-full" />
                ))}
            </div>
            <div className="grid gap-6 xl:grid-cols-2">
                <Skeleton className="h-90 w-full" />
                <Skeleton className="h-90 w-full" />
                <Skeleton className="h-52 w-full" />
                <Skeleton className="h-52 w-full" />
            </div>
        </div>
    );
}
