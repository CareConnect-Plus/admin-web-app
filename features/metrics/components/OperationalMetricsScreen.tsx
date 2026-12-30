"use client";

import * as React from "react";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { PageHeader } from "@/components/patterns/page";
import { Skeleton } from "@/components/ui/skeleton";
import { ExportButton } from "@/features/finance/components/FinanceBits";
import { FeatureAdoptionPanel } from "@/features/metrics/components/FeatureAdoptionPanel";
import { MetricFigures } from "@/features/metrics/components/MetricFigures";
import { TenantMixPanel } from "@/features/metrics/components/TenantMixPanel";
import { VisitsTrendPanel } from "@/features/metrics/components/VisitsTrendPanel";
import { EXPORT_COLUMNS, exportRows } from "@/features/metrics/lib/exportRows";
import {
    capped,
    METRICS_RANGES,
    RANGE_COPY,
    windowForMetrics,
    windowLabel,
    type MetricsRange,
} from "@/features/metrics/lib/range";
import { trendBars } from "@/features/metrics/lib/trend";
import { operationalMetricsStub } from "@/features/metrics/stubs/metrics";
import type { OperationalMetrics } from "@/features/metrics/types";
import { SegmentedControl } from "@/features/reports/components/ReportBits";
import { CustomRangePicker } from "@/features/reports/components/satisfaction/CustomRangePicker";
import { customWindow } from "@/features/reports/lib/period";
import { downloadCsv } from "@/lib/csv";

const PARAMS = {
    range: parseAsStringLiteral(METRICS_RANGES.map(r => r.value)).withDefault(
        "monthly",
    ),
    from: parseAsString,
    to: parseAsString,
};

type OperationalMetricsScreenProps = {
    /** Shows these figures for every range, such as the empty platform. */
    metrics?: OperationalMetrics;
};

/**
 * Cross tenant Operational Metrics for Super Admins (spec 0023): totals only,
 * no tenant is named. UI only. Figma nodes 4604:119344 (filled) and
 * 4604:119222 (empty).
 */
export function OperationalMetricsScreen(props: OperationalMetricsScreenProps) {
    return (
        <div className="flex flex-col gap-8">
            {/* The date range lives in the URL. */}
            <React.Suspense fallback={<ScreenFallback />}>
                <MetricsContent {...props} />
            </React.Suspense>
        </div>
    );
}

function MetricsHeader({ actions }: { actions?: React.ReactNode }) {
    return (
        <PageHeader
            title="Cross-Tenant Operational Metrics"
            description={
                <span className="block text-base leading-[normal]">
                    Aggregated and anonymized platform utilization and growth
                    across all CareConnect organizations
                </span>
            }
            actions={actions}
            className="[&>div]:items-center"
        />
    );
}

function MetricsContent({ metrics: fixed }: OperationalMetricsScreenProps) {
    const [params, setParams] = useQueryStates(PARAMS);
    const { range } = params;
    const span = windowForMetrics(range, customWindow(params.from, params.to));

    // STUB: becomes the metrics query for `span`, with its loading and error states.
    const metrics = fixed ?? operationalMetricsStub(range, span);
    const bars = trendBars(metrics.trend, span, range === "monthly");

    const chooseRange = (next: MetricsRange) => {
        // Custom starts from the range on screen, so the figures do not jump.
        const dates = next === "custom" ? span : { from: null, to: null };
        void setParams({ range: next, ...dates });
    };

    return (
        <>
            <MetricsHeader
                actions={
                    <ExportButton
                        onExport={() =>
                            // STUB: becomes the export endpoint.
                            downloadCsv(
                                `operational-metrics-${span.from}-to-${span.to}.csv`,
                                EXPORT_COLUMNS,
                                exportRows(metrics, range, bars),
                            )
                        }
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

            <MetricFigures metrics={metrics} range={range} />

            <div className="flex flex-col gap-6">
                <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
                    <VisitsTrendPanel
                        description={`${RANGE_COPY[range].visits} (${windowLabel(range, span)})`}
                        bars={bars}
                    />
                    <TenantMixPanel mix={metrics.tenantMix} />
                </div>
                <FeatureAdoptionPanel plans={metrics.adoption} />
            </div>
        </>
    );
}

function ScreenFallback() {
    return (
        <>
            <MetricsHeader />
            <div aria-busy="true" className="flex flex-col gap-8">
                <span role="status" className="sr-only">
                    Loading operational metrics
                </span>
                <Skeleton className="h-25.5 w-full" />
                <Skeleton className="h-74.5 w-full" />
                <Skeleton className="h-87.5 w-full" />
            </div>
        </>
    );
}
