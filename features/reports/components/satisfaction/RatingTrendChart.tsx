"use client";

import * as React from "react";
import { ChartNoAxesColumnIcon } from "lucide-react";
import {
    Area,
    AreaChart,
    Tooltip,
    XAxis,
    YAxis,
    type TooltipContentProps,
} from "recharts";

import { EmptyState } from "@/components/patterns/states";
import { formatRating, type RatingPoint } from "@/features/reports/lib/trend";
import { formatDate, formatNumber } from "@/lib/format";

/*
 * The chart tokens are not designed yet (docs/design.md, feature 31), so the
 * line uses chart 1, as on Financial reports. Every value is also in the
 * hover card and the hidden table under the chart.
 */
const LINE = "var(--chart-1)";
const HEIGHT = 213;
const axisTick = { fill: "var(--muted-foreground)", fontSize: 14 };

type Plotted = RatingPoint & { label: string };

/** Day numbers inside a month; "3 Oct" style once the range spans months. */
function plotted(points: readonly RatingPoint[]): {
    data: Plotted[];
    ticks: string[];
} {
    const long = points.length > 31;
    const data = points.map(point => ({
        ...point,
        label: long
            ? formatDate(point.date).replace(/ \d{4}$/, "")
            : point.tick,
    }));
    // Every other day across a month, every two weeks across a quarter, and
    // every four across a year, so the labels stay evenly spaced.
    const step =
        points.length > 180 ? 28 : long ? 14 : points.length > 10 ? 2 : 1;
    const ticks = data
        .filter((_, index) => (index + 1) % step === 0)
        .map(point => point.label);
    return { data, ticks };
}

function RatingTooltip({
    active,
    payload,
}: Pick<TooltipContentProps, "active" | "payload">) {
    const point = payload?.[0]?.payload as Plotted | undefined;
    if (!active || !point) return null;

    return (
        <div className="bg-tooltip text-tooltip-foreground flex flex-col gap-1 rounded-lg px-3 py-2.5 text-xs shadow-lg">
            <p className="font-medium">{formatDate(point.date)}</p>
            <p>
                {point.average === null
                    ? "No ratings"
                    : `${formatRating(point.average)} average from ${formatNumber(point.count)} ${point.count === 1 ? "rating" : "ratings"}`}
            </p>
        </div>
    );
}

/** The average rating per day across the chosen range (spec 0014). */
export function RatingTrendChart({
    points,
}: {
    points: readonly RatingPoint[];
}) {
    const titleId = React.useId();
    const gradientId = React.useId();
    const hasData = points.some(point => point.average !== null);
    const { data, ticks } = plotted(points);

    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex flex-col gap-5 rounded-xl border p-5 shadow-sm"
        >
            <h2 id={titleId} className="text-foreground text-lg font-semibold">
                Satisfaction Rating Trend Over Time
            </h2>
            {hasData ? (
                <>
                    {/* The picture is for sighted readers; the table below carries every value. */}
                    <div aria-hidden="true" className="w-full">
                        <AreaChart
                            responsive
                            style={{ width: "100%", height: HEIGHT + 40 }}
                            data={data}
                            margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
                            accessibilityLayer={false}
                        >
                            <defs>
                                <linearGradient
                                    id={gradientId}
                                    x1="0"
                                    y1="0"
                                    x2="0"
                                    y2="1"
                                >
                                    <stop
                                        offset="0%"
                                        stopColor={LINE}
                                        stopOpacity={0.12}
                                    />
                                    <stop
                                        offset="100%"
                                        stopColor={LINE}
                                        stopOpacity={0}
                                    />
                                </linearGradient>
                            </defs>
                            {/* Headroom above 5 keeps a perfect day off the top edge. */}
                            <YAxis hide domain={[1, 5.3]} />
                            <XAxis
                                dataKey="label"
                                ticks={ticks}
                                interval="preserveStartEnd"
                                tickLine={false}
                                axisLine={false}
                                tick={axisTick}
                                tickMargin={16}
                                height={40}
                                padding={{ left: 20, right: 20 }}
                            />
                            <Tooltip
                                cursor={{ stroke: LINE, strokeWidth: 1 }}
                                content={props => <RatingTooltip {...props} />}
                            />
                            <Area
                                dataKey="average"
                                type="linear"
                                stroke={LINE}
                                strokeWidth={2}
                                fill={`url(#${gradientId})`}
                                // A day without ratings is a gap, so a day
                                // between two gaps shows only as its dot.
                                connectNulls={false}
                                dot={{
                                    r: data.length > 31 ? 2 : 3,
                                    fill: LINE,
                                    stroke: "none",
                                }}
                                activeDot={{
                                    r: 5,
                                    fill: "var(--card)",
                                    stroke: LINE,
                                    strokeWidth: 2,
                                }}
                                isAnimationActive={false}
                            />
                        </AreaChart>
                    </div>
                    {/* On the table itself, sr-only would not limit its height. */}
                    <div className="sr-only">
                        <table>
                            <caption>
                                Average satisfaction rating, by day
                            </caption>
                            <thead>
                                <tr>
                                    <th scope="col">Date</th>
                                    <th scope="col">Average rating</th>
                                    <th scope="col">Ratings</th>
                                </tr>
                            </thead>
                            <tbody>
                                {points.map(point => (
                                    <tr key={point.date}>
                                        <th scope="row">
                                            {formatDate(point.date)}
                                        </th>
                                        <td>
                                            {point.average === null
                                                ? "No ratings"
                                                : formatRating(point.average)}
                                        </td>
                                        <td>{point.count}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            ) : (
                <EmptyState
                    icon={ChartNoAxesColumnIcon}
                    title="No data available"
                    text="No rating trends available yet. Satisfaction trends will appear here once patients submit ratings for completed visits."
                    className="min-h-87"
                />
            )}
        </section>
    );
}
