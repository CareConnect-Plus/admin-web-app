import * as React from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

type MetricCardProps = {
    label: string;
    /** null when the figure is unknown: shows "–", never 0. */
    value: number | null;
    /** Shows its own skeleton while the figure loads. */
    loading?: boolean;
    /** "number" shows 12,480; "money" shows ₦12,480.00. Never K or M. */
    format?: "number" | "money";
    className?: string;
};

/**
 * One headline figure. Place cards inside a `MetricGroup` (a description
 * list), so each label and figure are announced as a pair.
 */
function MetricCard({
    label,
    value,
    loading = false,
    format = "number",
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
                ) : format === "money" ? (
                    formatMoney(value)
                ) : (
                    formatNumber(value)
                )}
            </dd>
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
