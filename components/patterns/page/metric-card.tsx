import * as React from "react";
import Link from "next/link";

import { Skeleton } from "@/components/ui/skeleton";
import {
    formatMoney,
    formatNumber,
    formatPercent,
    formatPrice,
} from "@/lib/format";
import { cn } from "@/lib/utils";

type MetricFormat = "number" | "money" | "price" | "percent";

type MetricCardProps = {
    label: string;
    /** null when the figure is unknown: shows "–", never 0. */
    value: number | null;
    /** Shows its own skeleton while the figure loads. */
    loading?: boolean;
    /**
     * "number" shows 12,480; "money" shows ₦12,480.00 (never K or M);
     * "price" shows ₦12,480, for subscription prices;
     * "percent" takes a ratio, so 0.876 shows 87.6%.
     */
    format?: MetricFormat;
    /** Decimal places for "percent". Default 1. */
    digits?: number;
    /** Shows the figure as a part of a whole, "83 / 96" (read as "83 of 96"). */
    total?: number;
    /** A word after the figure, as in "8 courses". */
    unit?: string;
    /** A supporting line under the figure. */
    hint?: string;
    /**
     * Makes the hint a button whose click area covers the whole card, such
     * as "Click to isolate revoked consent events".
     */
    onHintClick?: () => void;
    /** The same, as a link to another page. */
    hintHref?: string;
    className?: string;
    /** Type overrides for one line, when a Figma card is set larger than the kit. */
    labelClassName?: string;
    valueClassName?: string;
    hintClassName?: string;
};

function formatFigure(value: number, format: MetricFormat, digits = 1) {
    if (format === "money") return formatMoney(value);
    if (format === "price") return formatPrice(value);
    if (format === "percent") return formatPercent(value, digits);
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
    digits,
    total,
    unit,
    hint,
    onHintClick,
    hintHref,
    className,
    labelClassName,
    valueClassName,
    hintClassName,
}: MetricCardProps) {
    return (
        <div
            data-slot="metric-card"
            aria-busy={loading || undefined}
            className={cn(
                "border-border bg-card flex flex-col gap-2 rounded-xl border p-5 shadow-sm",
                (onHintClick || hintHref) &&
                    "hover:border-input has-focus-visible:outline-ring relative transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-solid",
                className,
            )}
        >
            <dt
                className={cn(
                    "text-muted-foreground text-sm font-medium",
                    labelClassName,
                )}
            >
                {label}
            </dt>
            {/* `text-metric` stays out of `cn`, which would read it as a colour. */}
            <dd
                className={`text-metric ${cn("text-foreground font-bold tabular-nums", valueClassName)}`}
            >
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
                            {formatFigure(value, format, digits)} /{" "}
                            {formatFigure(total, format)}
                        </span>
                        <span className="sr-only">
                            {formatFigure(value, format, digits)} of{" "}
                            {formatFigure(total, format)}
                        </span>
                    </>
                ) : (
                    `${formatFigure(value, format, digits)}${unit ? ` ${unit}` : ""}`
                )}
            </dd>
            {hint && (
                <dd
                    className={cn(
                        "text-muted-foreground text-sm",
                        hintClassName,
                    )}
                >
                    {hintHref ? (
                        <Link
                            href={hintHref}
                            className="outline-none after:absolute after:inset-0 after:rounded-xl"
                        >
                            {hint}
                        </Link>
                    ) : onHintClick ? (
                        <button
                            type="button"
                            onClick={onHintClick}
                            className="cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-xl"
                        >
                            {hint}
                        </button>
                    ) : (
                        hint
                    )}
                </dd>
            )}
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
