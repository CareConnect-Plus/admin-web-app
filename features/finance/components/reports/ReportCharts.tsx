"use client";

import * as React from "react";
import {
    Bar,
    BarChart,
    Line,
    LineChart,
    Tooltip,
    XAxis,
    type TooltipContentProps,
} from "recharts";

import type {
    ReportPeriod,
    ReportPoint,
} from "@/features/finance/stubs/reports";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

/** One plotted measure: its name, and the colour that marks it. */
type Series = {
    key: "a" | "b";
    label: string;
    color: string;
    /** The legend dot, on white. */
    dot: string;
    /** The dot in the dark tooltip, when the legend dot would vanish there. */
    tooltipDot?: string;
};

/*
 * The chart tokens are not designed yet (docs/design.md, feature 31). These
 * colours were run through the dataviz palette check on white:
 * brand 600 with teal 500 passes every colour vision check. Teal 500 and the
 * grey track sit below 3:1 on white, so every value is also given in the
 * tooltip, the hidden data table and the ledger under the chart.
 */
const ORANGE = "var(--chart-1)";
const TEAL = "var(--color-teal-500)";
const TRACK = "var(--border)";

const REVENUE_SERIES: Series[] = [
    {
        key: "a",
        label: "Invoiced (NGN)",
        color: TRACK,
        dot: "bg-border",
        tooltipDot: "bg-tooltip-foreground",
    },
    { key: "b", label: "Collected (NGN)", color: ORANGE, dot: "bg-chart-1" },
];

const EARNINGS_SERIES: Series[] = [
    { key: "a", label: "Net earnings", color: ORANGE, dot: "bg-chart-1" },
    {
        key: "b",
        label: "Deductions applied",
        color: TEAL,
        dot: "bg-[var(--color-teal-500)]",
    },
];

const HEIGHT = 260;

/** Which x axis ticks to print: every other day across a month. */
function ticksFor(points: readonly ReportPoint[], period: ReportPeriod) {
    if (period !== "monthly") return points.map(point => point.tick);
    return points.filter((_, index) => index % 2 === 1).map(p => p.tick);
}

/** The titled white card that holds a chart and its legend. */
function ChartCard({
    title,
    series,
    points,
    children,
}: {
    title: string;
    series: Series[];
    points: readonly ReportPoint[];
    children: React.ReactNode;
}) {
    const titleId = React.useId();

    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex flex-col gap-4 rounded-xl border px-5 pt-5 pb-4 shadow-sm"
        >
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <h2
                    id={titleId}
                    className="text-foreground text-lg font-semibold"
                >
                    {title}
                </h2>
                <ul className="flex flex-wrap items-center gap-4 text-sm">
                    {series.map(item => (
                        <li
                            key={item.key}
                            className="text-muted-foreground flex items-center gap-2"
                        >
                            <span
                                aria-hidden="true"
                                className={cn("size-2 rounded-full", item.dot)}
                            />
                            {item.label}
                        </li>
                    ))}
                </ul>
            </div>
            {/* The picture is for sighted readers; the table below carries every value. */}
            <div aria-hidden="true" className="w-full">
                {children}
            </div>
            <SeriesTable title={title} series={series} points={points} />
        </section>
    );
}

/** Every plotted value, for screen readers. */
function SeriesTable({
    title,
    series,
    points,
}: {
    title: string;
    series: Series[];
    points: readonly ReportPoint[];
}) {
    return (
        <table className="sr-only">
            <caption>{title}, by day</caption>
            <thead>
                <tr>
                    <th scope="col">Date</th>
                    {series.map(item => (
                        <th key={item.key} scope="col">
                            {item.label}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {points.map(point => (
                    <tr key={point.date}>
                        <th scope="row">{formatDate(point.date)}</th>
                        {series.map(item => (
                            <td key={item.key}>
                                {formatMoney(point[item.key])}
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

/** The dark hover card: the day, then each series' name and value beside its dot. */
function ChartTooltip({
    active,
    payload,
    series,
}: Pick<TooltipContentProps, "active" | "payload"> & { series: Series[] }) {
    const point = payload?.[0]?.payload as ReportPoint | undefined;
    if (!active || !point) return null;

    return (
        <div className="bg-tooltip text-tooltip-foreground flex flex-col gap-2 rounded-lg px-3 py-2.5 text-xs shadow-lg">
            <p className="font-medium">{formatDate(point.date)}</p>
            <ul className="flex flex-col gap-1.5">
                {series.map(item => (
                    <li key={item.key} className="flex items-center gap-2">
                        <span
                            aria-hidden="true"
                            className={cn(
                                "size-2 shrink-0 rounded-full",
                                item.tooltipDot ?? item.dot,
                            )}
                        />
                        <span>{item.label}</span>
                        <span className="ml-auto pl-3 font-medium tabular-nums">
                            {formatMoney(point[item.key])}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

const axisTick = { fill: "var(--muted-foreground)", fontSize: 14 };

/**
 * Invoiced against collected, one bar a day. The grey bar is the amount
 * invoiced; the orange bar inside it, from the baseline, is what was collected.
 */
export function RevenueChart({
    points,
    period,
}: {
    points: readonly ReportPoint[];
    period: ReportPeriod;
}) {
    return (
        <ChartCard
            title="Invoiced vs. Collected Comparison"
            series={REVENUE_SERIES}
            points={points}
        >
            <BarChart
                responsive
                style={{ width: "100%", height: HEIGHT }}
                data={points as ReportPoint[]}
                margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
                barCategoryGap="28%"
                accessibilityLayer={false}
            >
                <XAxis
                    dataKey="tick"
                    xAxisId="value"
                    ticks={ticksFor(points, period)}
                    tickLine={false}
                    axisLine={false}
                    tick={axisTick}
                    tickMargin={12}
                />
                {/* The collected bar sits on its own hidden axis so it overlays the invoiced bar. */}
                <XAxis dataKey="tick" xAxisId="overlay" hide height={0} />
                <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    content={props => (
                        <ChartTooltip {...props} series={REVENUE_SERIES} />
                    )}
                />
                <Bar
                    dataKey="a"
                    xAxisId="value"
                    fill={TRACK}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                    isAnimationActive={false}
                />
                <Bar
                    dataKey="b"
                    xAxisId="overlay"
                    fill={ORANGE}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                    isAnimationActive={false}
                />
            </BarChart>
        </ChartCard>
    );
}

/** Net earnings and deductions applied, day by day, on one money scale. */
export function EarningsChart({
    points,
    period,
}: {
    points: readonly ReportPoint[];
    period: ReportPeriod;
}) {
    return (
        <ChartCard
            title="Gross vs. Deductions & Net Earnings Breakdown"
            series={EARNINGS_SERIES}
            points={points}
        >
            <LineChart
                responsive
                style={{ width: "100%", height: HEIGHT }}
                data={points as ReportPoint[]}
                margin={{ top: 16, right: 4, bottom: 0, left: 4 }}
                accessibilityLayer={false}
            >
                <XAxis
                    dataKey="tick"
                    ticks={ticksFor(points, period)}
                    tickLine={false}
                    axisLine={false}
                    tick={axisTick}
                    tickMargin={12}
                    padding={{ left: 8, right: 8 }}
                />
                <Tooltip
                    cursor={{ stroke: ORANGE, strokeWidth: 1 }}
                    content={props => (
                        <ChartTooltip {...props} series={EARNINGS_SERIES} />
                    )}
                />
                {EARNINGS_SERIES.map(item => (
                    <Line
                        key={item.key}
                        dataKey={item.key}
                        type="monotone"
                        stroke={item.color}
                        strokeWidth={2}
                        dot={false}
                        activeDot={{
                            r: 5,
                            fill: "var(--card)",
                            stroke: item.color,
                            strokeWidth: 2,
                        }}
                        isAnimationActive={false}
                    />
                ))}
            </LineChart>
        </ChartCard>
    );
}
