"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { PageHeader } from "@/components/patterns/page";
import { AccessDeniedState, ErrorState } from "@/components/patterns/states";
import { Skeleton } from "@/components/ui/skeleton";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { ExportButton } from "@/features/finance/components/FinanceBits";
import {
    metricsMutations,
    metricsQueries,
} from "@/features/metrics/api/metricsQueries";
import { FeatureAdoptionPanel } from "@/features/metrics/components/FeatureAdoptionPanel";
import { MetricFigures } from "@/features/metrics/components/MetricFigures";
import { TenantMixPanel } from "@/features/metrics/components/TenantMixPanel";
import { VisitsTrendPanel } from "@/features/metrics/components/VisitsTrendPanel";
import {
    capped,
    METRICS_RANGES,
    RANGE_COPY,
    windowForMetrics,
    windowLabel,
    type MetricsRange,
} from "@/features/metrics/lib/range";
import { trendBars } from "@/features/metrics/lib/trend";
import type { OperationalMetrics } from "@/features/metrics/types";
import { SegmentedControl } from "@/features/reports/components/ReportBits";
import { CustomRangePicker } from "@/features/reports/components/satisfaction/CustomRangePicker";
import { customWindow, type DateWindow } from "@/features/reports/lib/period";
import { useNow } from "@/hooks/useNow";
import { isAccessDenied } from "@/lib/api/errors";
import { downloadBlob } from "@/lib/csv";
import { formatTime, toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";

const PARAMS = {
    range: parseAsStringLiteral(METRICS_RANGES.map(r => r.value)).withDefault(
        "monthly",
    ),
    from: parseAsString,
    to: parseAsString,
};

const STATE_CARD = "border-border bg-card rounded-xl border";

/**
 * Cross tenant Operational Metrics for Super Admins (spec 0023): totals only,
 * no tenant is named. Figma nodes 4604:119344 (filled) and 4604:119222 (empty).
 */
export function OperationalMetricsScreen() {
    return (
        <div className="flex flex-col gap-8">
            {/* The date range lives in the URL. */}
            <React.Suspense fallback={<ScreenFallback />}>
                <MetricsContent />
            </React.Suspense>
        </div>
    );
}

function MetricsHeader({
    titleRef,
    updatedAt,
    actions,
}: {
    titleRef?: React.RefObject<HTMLHeadingElement | null>;
    /** When the figures on screen arrived. */
    updatedAt?: number;
    actions?: React.ReactNode;
}) {
    return (
        <PageHeader
            title="Cross-Tenant Operational Metrics"
            titleRef={titleRef}
            description={
                <>
                    <span className="block text-base leading-[normal]">
                        Aggregated and anonymized platform utilization and
                        growth across all CareConnect organizations
                    </span>
                    {updatedAt !== undefined && (
                        <span className="mt-1 block text-sm leading-[normal]">
                            Updated {formatTime(updatedAt)}
                        </span>
                    )}
                </>
            }
            actions={actions}
            className="[&>div]:items-center"
        />
    );
}

function MetricsContent() {
    const [params, setParams] = useQueryStates(PARAMS);
    const { range } = params;
    // From a clock that ticks, so a page left open moves on to the new day.
    const today = toIsoDate(useNow());
    const span = windowForMetrics(
        range,
        customWindow(params.from, params.to),
        today,
    );
    const query = useQuery(metricsQueries.report(span));
    const { data, error, errorUpdatedAt, dataUpdatedAt } = query;
    const exporting = useMutation(
        metricsMutations.exportReport(useQueryClient()),
    );
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    // Access can be removed while the page is open, so this hides everything.
    if (isAccessDenied(error))
        return (
            <>
                <MetricsHeader />
                <div className={STATE_CARD}>
                    <AccessDeniedState />
                </div>
            </>
        );

    const chooseRange = (next: MetricsRange) => {
        // Custom starts from the range on screen, so the figures do not jump.
        const dates = next === "custom" ? span : { from: null, to: null };
        void setParams({ range: next, ...dates });
    };

    const exportFile = () =>
        exporting.mutate(span, {
            onSuccess: file => {
                // ASSUMED: a CSV, as the contract does not name the format.
                downloadBlob(
                    `operational-metrics-${span.from}-to-${span.to}.csv`,
                    file,
                );
                notify.success(
                    "Operational metrics exported",
                    "Check your downloads folder for the CSV file.",
                );
            },
        });

    const retry = async () => {
        const { isSuccess } = await query.refetch({ cancelRefetch: false });
        // The button goes away with the error.
        if (isSuccess) titleRef.current?.focus();
    };

    return (
        <>
            <MetricsHeader
                titleRef={titleRef}
                updatedAt={data && dataUpdatedAt}
                actions={
                    <ExportButton
                        loading={exporting.isPending}
                        onExport={exportFile}
                    />
                }
            />

            <div className="border-border bg-card rounded-md border px-5.75 py-3.75 [&>div>span]:leading-4.5">
                <SegmentedControl
                    label="Date Range"
                    value={range}
                    options={METRICS_RANGES}
                    onChange={chooseRange}
                    after={
                        range === "custom" && (
                            <CustomRangePicker
                                value={span}
                                onChange={next => void setParams(capped(next))}
                            />
                        )
                    }
                />
            </div>

            <RefreshNotice queries={[query]} retryLabel="Retry" />

            {data ? (
                <MetricsReport metrics={data} range={range} window={span} />
            ) : errorUpdatedAt > 0 ? (
                // A new try clears `error`, so its time tells that one failed.
                <div className={STATE_CARD}>
                    <ErrorState
                        title="We could not load the operational metrics"
                        retrying={query.isFetching}
                        onRetry={() => void retry()}
                    />
                </div>
            ) : (
                <LoadingFigures />
            )}
        </>
    );
}

function MetricsReport({
    metrics,
    range,
    window,
}: {
    metrics: OperationalMetrics;
    range: MetricsRange;
    window: DateWindow;
}) {
    return (
        <>
            <MetricFigures metrics={metrics} range={range} window={window} />

            <div className="flex flex-col gap-6">
                <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
                    <VisitsTrendPanel
                        description={`${RANGE_COPY[range].visits} (${windowLabel(range, window)})`}
                        bars={trendBars(
                            metrics.trend,
                            window,
                            range === "monthly",
                        )}
                    />
                    <TenantMixPanel mix={metrics.tenantMix} />
                </div>
                <FeatureAdoptionPanel plans={metrics.adoption} />
            </div>
        </>
    );
}

function LoadingFigures() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span role="status" className="sr-only">
                Loading operational metrics
            </span>
            <Skeleton className="h-25.5 w-full" />
            <Skeleton className="h-74.5 w-full" />
            <Skeleton className="h-87.5 w-full" />
        </div>
    );
}

function ScreenFallback() {
    return (
        <>
            <MetricsHeader />
            <LoadingFigures />
        </>
    );
}
