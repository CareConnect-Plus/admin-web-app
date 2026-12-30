import {
    figuresOf,
    figureText,
} from "@/features/metrics/components/MetricFigures";
import {
    adoptionRate,
    FEATURES,
    planLabel,
} from "@/features/metrics/components/FeatureAdoptionPanel";
import { MIX_ROWS } from "@/features/metrics/components/TenantMixPanel";
import type { MetricsRange } from "@/features/metrics/lib/range";
import type { TrendBar } from "@/features/metrics/lib/trend";
import type { OperationalMetrics } from "@/features/metrics/types";
import type { CsvColumn } from "@/lib/csv";
import { formatPercent } from "@/lib/format";

export type ExportRow = {
    section: string;
    metric: string;
    value: string | number | null;
    /** Against the same number of days before. Headline figures only. */
    change?: string | null;
};

export const EXPORT_COLUMNS: CsvColumn<ExportRow>[] = [
    { header: "Section", value: row => row.section },
    { header: "Metric", value: row => row.metric },
    { header: "Value", value: row => row.value },
    { header: "Change", value: row => row.change },
];

/** STUB: every figure on screen, one per row; becomes the export endpoint. */
export function exportRows(
    metrics: OperationalMetrics,
    range: MetricsRange,
    bars: readonly TrendBar[],
): ExportRow[] {
    const { tenantMix } = metrics;
    return [
        ...figuresOf(metrics, range).map(figure => ({
            section: "Headline figures",
            metric: figure.label,
            value: figure.metric?.value ?? null,
            change: figureText(figure).change,
        })),
        ...bars.map(bar => ({
            section: "Visits completed trend",
            metric: bar.span,
            value: bar.visits,
        })),
        ...MIX_ROWS.map(({ key, label }) => ({
            section: "Tenant growth and mix",
            metric: label,
            value: tenantMix?.[key] ?? null,
        })),
        ...metrics.adoption.flatMap(plan =>
            FEATURES.map(({ key, label }) => {
                const rate = adoptionRate(plan, key);
                return {
                    section: "Feature adoption",
                    metric: `${label}, ${planLabel(plan)}`,
                    value: rate === null ? null : formatPercent(rate),
                };
            }),
        ),
    ];
}
