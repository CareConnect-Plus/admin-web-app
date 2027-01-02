"use client";

import * as React from "react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Tooltip,
    XAxis,
    YAxis,
    type TooltipContentProps,
} from "recharts";

import { money } from "@/features/finance/components/FinanceKit";
import { formatMonth } from "@/features/finance/lib/days";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/** One month's two amounts. A missing amount draws no bar. */
export type ChartPoint = {
    /** Any day of the month, such as "2026-11-01". */
    date: string;
    a: number | null;
    b: number | null;
};
/** One plotted measure: its name, and the colour that marks it. */
type Series = { key: "a" | "b"; label: string; color: string; dot: string };

/*
 * The chart tokens are not designed yet (docs/design.md, feature 31). These
 * colours were run through the dataviz palette check on white: brand 600 with
 * teal 500 passes every colour vision check. Teal 500 sits below 3:1 on white,
 * so every value is also in the tooltip, the hidden table and the ledger.
 */
const ORANGE = { color: "var(--chart-1)", dot: "bg-chart-1" };
const TEAL = {
    color: "var(--color-teal-500)",
    dot: "bg-[var(--color-teal-500)]",
};
const seriesOf = (
    [a, b]: readonly [string, string],
    main: "a" | "b",
): Series[] => [
    { key: "a", label: a, ...(main === "a" ? ORANGE : TEAL) },
    { key: "b", label: b, ...(main === "b" ? ORANGE : TEAL) },
];

const HEIGHT = 260;

/** The titled white card that holds a chart and its legend. */
function ChartCard({
    title,
    series,
    points,
    children,
}: {
    title: string;
    series: Series[];
    points: readonly ChartPoint[];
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
    points: readonly ChartPoint[];
}) {
    return (
        <table className="sr-only">
            <caption>{title}, by month</caption>
            <thead>
                <tr>
                    <th scope="col">Month</th>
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
                        <th scope="row">{formatMonth(point.date)}</th>
                        {series.map(item => (
                            <td key={item.key}>{money(point[item.key])}</td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

/** The dark hover card: the month, then each series' name and value beside its dot. */
function ChartTooltip({
    active,
    payload,
    series,
}: Pick<TooltipContentProps, "active" | "payload"> & { series: Series[] }) {
    const point = payload?.[0]?.payload as ChartPoint | undefined;
    if (!active || !point) return null;

    return (
        <div className="bg-tooltip text-tooltip-foreground flex flex-col gap-2 rounded-lg px-3 py-2.5 text-xs shadow-lg">
            <p className="font-medium">{formatMonth(point.date)}</p>
            <ul className="flex flex-col gap-1.5">
                {series.map(item => (
                    <li key={item.key} className="flex items-center gap-2">
                        <span
                            aria-hidden="true"
                            className={cn(
                                "size-2 shrink-0 rounded-full",
                                item.dot,
                            )}
                        />
                        <span>{item.label}</span>
                        <span className="ml-auto pl-3 font-medium tabular-nums">
                            {money(point[item.key])}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

const axisTick = { fill: "var(--muted-foreground)", fontSize: 14 };

/**
 * Two amounts side by side for each month. A report covers one to three
 * months, so it is always bars (spec 0010).
 */
export function MonthChart({
    title,
    labels,
    main,
    points,
}: {
    title: string;
    /** What the first and the second bar are. */
    labels: readonly [string, string];
    /** The bar the chart is about, drawn in orange as in the Figma. */
    main: "a" | "b";
    points: readonly ChartPoint[];
}) {
    const series = seriesOf(labels, main);
    return (
        <ChartCard title={title} series={series} points={points}>
            <BarChart
                responsive
                style={{ width: "100%", height: HEIGHT }}
                data={points as ChartPoint[]}
                margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
                barGap={2}
                accessibilityLayer={false}
            >
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                    dataKey="date"
                    tickFormatter={formatMonth}
                    tickLine={false}
                    axisLine={false}
                    tick={axisTick}
                    tickMargin={12}
                />
                <YAxis
                    tickFormatter={formatNumber}
                    tickLine={false}
                    axisLine={false}
                    tick={axisTick}
                    width="auto"
                />
                <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    content={props => (
                        <ChartTooltip {...props} series={series} />
                    )}
                />
                {series.map(item => (
                    <Bar
                        key={item.key}
                        dataKey={item.key}
                        fill={item.color}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={24}
                        isAnimationActive={false}
                    />
                ))}
            </BarChart>
        </ChartCard>
    );
}
