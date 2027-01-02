import { MetricGroup } from "@/components/patterns/page";
import {
    comparedWith,
    RANGE_COPY,
    type MetricsRange,
} from "@/features/metrics/lib/range";
import type { Metric, OperationalMetrics } from "@/features/metrics/types";
import { Dash } from "@/features/reports/components/ReportBits";
import type { DateWindow } from "@/features/reports/lib/period";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

type Figure = {
    id: string;
    label: string;
    metric: Metric | null;
    hint: string;
    /**
     * "added" is a count of new things: +9, and +2 rather than a percentage.
     * "latest" never has an earlier figure to compare with.
     */
    kind?: "added" | "latest";
};

/** One decimal at most: 443.96 gives "444", 12.34 gives "12.3". */
const rounded = (value: number) => Math.round(value * 10) / 10;

/** "+6.4", "−1.2" or "0". */
function signed(value: number) {
    const figure = rounded(value);
    if (figure === 0) return "0";
    return `${figure > 0 ? "+" : "−"}${formatNumber(Math.abs(figure))}`;
}

/** The six headline figures, in the Figma's order. */
function figuresOf(metrics: OperationalMetrics, range: MetricsRange): Figure[] {
    const copy = RANGE_COPY[range];
    const active = metrics.tenantMix?.active;

    return [
        {
            id: "patients",
            label: "Total active patients",
            metric: metrics.activePatients,
            hint: "Aggregate, cross-tenant",
        },
        {
            id: "carers",
            label: "Total active carers",
            metric: metrics.activeCarers,
            hint: "Aggregate workforce across all orgs",
        },
        {
            id: "visits",
            label: "Total visits completed",
            metric: metrics.visitsCompleted,
            hint: copy.visits,
        },
        {
            id: "tenants",
            label: "New tenants added",
            metric: metrics.newTenants,
            hint: copy.newTenants,
            kind: "added",
        },
        {
            id: "average",
            label: "Average visits per tenant",
            metric: metrics.averageVisitsPerTenant,
            hint:
                active === undefined
                    ? "Mean utilization across active orgs"
                    : `Mean utilization across ${formatNumber(active)} active ${active === 1 ? "org" : "orgs"}`,
        },
        {
            id: "users",
            label: "Platform active users",
            metric: metrics.activeUsers,
            hint: "App users who last signed in during this period",
            kind: "latest",
        },
    ];
}

/** How a figure and its change read, or null when the server has none. */
function figureText({ metric, kind }: Figure): {
    value: string | null;
    change: string | null;
    /** Above, below or equal to 0: the change's colour. */
    direction: number;
} {
    const value = metric?.value ?? null;
    const previous = metric?.previous ?? null;
    // Only the latest sign in is stored, so active users have no change.
    const percent = kind === "latest" ? null : (metric?.changePercent ?? null);

    if (kind === "added") {
        const change =
            value === null || previous === null ? null : value - previous;
        return {
            value: value === null ? null : signed(value),
            change: change === null ? null : signed(change),
            direction: Math.sign(change ?? 0),
        };
    }
    return {
        value: value === null ? null : formatNumber(rounded(value)),
        change: percent === null ? null : `${signed(percent)}%`,
        direction: percent === null ? 0 : Math.sign(rounded(percent)),
    };
}

/**
 * One figure with its change beside it. The padding is 19px because the
 * Figma's 20px includes the 1px border.
 */
function FigureCard({ figure, versus }: { figure: Figure; versus: string }) {
    const { value, change, direction } = figureText(figure);

    return (
        <div className="border-border bg-card flex flex-col gap-2 rounded-xl border p-4.75 shadow-xs">
            <dt className="text-muted-foreground text-base leading-[normal] font-medium">
                {figure.label}
            </dt>
            <dd className="flex flex-wrap items-end gap-x-2">
                <span className="text-foreground text-[2rem] leading-[normal] font-bold">
                    {value ?? <Dash />}
                </span>
                <span className="flex items-center gap-2 pb-1 text-sm leading-[normal]">
                    <span
                        className={cn(
                            "text-muted-foreground font-semibold",
                            direction > 0 && "text-success",
                            direction < 0 && "text-danger",
                        )}
                    >
                        {change ?? <Dash label="No earlier figure" />}
                    </span>
                    <span className="text-muted-foreground font-medium whitespace-nowrap">
                        {versus}
                    </span>
                </span>
            </dd>
            <dd className="text-muted-foreground text-sm leading-[normal]">
                {figure.hint}
            </dd>
        </div>
    );
}

export function MetricFigures({
    metrics,
    range,
    window,
}: {
    metrics: OperationalMetrics;
    range: MetricsRange;
    window: DateWindow;
}) {
    return (
        <MetricGroup>
            {figuresOf(metrics, range).map(figure => (
                <FigureCard
                    key={figure.id}
                    figure={figure}
                    versus={comparedWith(window)}
                />
            ))}
        </MetricGroup>
    );
}
