import * as React from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

type MetricFormat = "number" | "money" | "percent";

type MetricCardProps = {
    label: string;
    /** null when the figure is unknown: shows "–", never 0. */
    value: number | null;
    /** Shows its own skeleton while the figure loads. */
    loading?: boolean;
    /**
     * "number" shows 12,480; "money" shows ₦12,480.00 (never K or M);
     * "percent" takes a ratio, so 0.876 shows 87.6%.
     */
    format?: MetricFormat;
    /** Shows the figure as a part of a whole, "83 / 96" (read as "83 of 96"). */
    total?: number;
    /** A supporting line under the figure. */
    hint?: string;
    className?: string;
};

function formatFigure(value: number, format: MetricFormat) {
    if (format === "money") return formatMoney(value);
    if (format === "percent") return formatPercent(value, 1);
    return formatNumber(value);
}

/**
 * One headline figure. Place cards inside a `MetricGroup` (a description
 * list), so each label and figure are announced as a pair.
 */
function MetricCard({
    label,
    value,
    loading = false,
    format = "number",
    total,
    hint,
    className,
}: MetricCardProps) {
    return (
        <div
            data-slot="metric-card"
            aria-busy={loading || undefined}
            className={cn(
                "border-border bg-card flex flex-col gap-2 rounded-xl border p-5 shadow-sm",
                className,
            )}
        >
            <dt className="text-muted-foreground text-sm font-medium">
                {label}
            </dt>
            <dd className="text-foreground text-metric font-bold tabular-nums">
                {loading ? (
                    <>
                        <span className="sr-only">Loading</span>
                        <Skeleton className="my-1 h-8 w-24" />
                    </>
                ) : value === null ? (
                    <>
                        <span aria-hidden="true">–</span>
                        <span className="sr-only">Not available</span>
                    </>
                ) : total !== undefined ? (
                    <>
                        <span aria-hidden="true">
                            {formatFigure(value, format)} /{" "}
                            {formatFigure(total, format)}
                        </span>
                        <span className="sr-only">
                            {formatFigure(value, format)} of{" "}
                            {formatFigure(total, format)}
                        </span>
                    </>
                ) : (
                    formatFigure(value, format)
                )}
            </dd>
            {hint && <dd className="text-muted-foreground text-sm">{hint}</dd>}
        </div>
    );
}

/** A row of metric cards: three across on desktop, as in the Figma. */
function MetricGroup({ className, ...props }: React.ComponentProps<"dl">) {
    return (
        <dl
            data-slot="metric-group"
            className={cn(
                "grid gap-6 sm:grid-cols-2 lg:grid-cols-3",
                className,
            )}
            {...props}
        />
    );
}

export { MetricCard, MetricGroup };
export type { MetricCardProps };
