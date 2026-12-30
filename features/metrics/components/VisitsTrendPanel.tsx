"use client";

import {
    Bar,
    BarChart,
    CartesianGrid,
    Tooltip,
    XAxis,
    YAxis,
    type TooltipContentProps,
} from "recharts";

import { EmptyState } from "@/components/patterns/states";
import { DashboardPanel } from "@/features/dashboard/components/platform/DashboardPanel";
import { CalendarSolidIcon } from "@/features/metrics/icons";
import { scaleMarks, type TrendBar } from "@/features/metrics/lib/trend";
import { formatNumber } from "@/lib/format";

/** The Figma's chart box: the scale runs from y 11 to y 201 of 233. */
const HEIGHT = 233;
const axisTick = { fill: "var(--muted-foreground)", fontSize: 12 };

const visitsText = (visits: number) =>
    `${formatNumber(visits)} completed ${visits === 1 ? "visit" : "visits"}`;

function TrendTooltip({
    active,
    payload,
}: Pick<TooltipContentProps, "active" | "payload">) {
    const bar = payload?.[0]?.payload as TrendBar | undefined;
    if (!active || !bar) return null;

    return (
        <div className="bg-tooltip text-tooltip-foreground flex flex-col gap-1 rounded-lg px-3 py-2.5 text-xs shadow-lg">
            <p className="font-medium">{bar.span}</p>
            <p>{visitsText(bar.visits)}</p>
        </div>
    );
}

/** Completed visits across every tenant, over the chosen range. */
export function VisitsTrendPanel({
    description,
    bars,
}: {
    description: string;
    bars: readonly TrendBar[];
}) {
    const highest = Math.max(0, ...bars.map(bar => bar.visits));
    const marks = scaleMarks(highest);
    // 56px as in the Figma, wider once the labels pass "9,999".
    const longest = formatNumber(marks[marks.length - 1]).length;
    const scaleWidth = Math.max(56, 16 + longest * 7.5);

    return (
        <DashboardPanel
            title="Visits Completed Trend"
            description={description}
        >
            {highest === 0 ? (
                <EmptyState
                    size="panel"
                    icon={CalendarSolidIcon}
                    title="No completed visits yet"
                    text="Completed visits will appear here once carers have successfully checked out of their scheduled visits."
                    className="min-h-58.25"
                />
            ) : (
                <>
                    {/* The picture is for sighted readers; the table below carries every value. */}
                    <div aria-hidden="true" className="w-full">
                        <BarChart
                            responsive
                            style={{ width: "100%", height: HEIGHT }}
                            data={bars as TrendBar[]}
                            margin={{ top: 11, right: 0, bottom: 0, left: 0 }}
                            accessibilityLayer={false}
                        >
                            <CartesianGrid
                                vertical={false}
                                stroke="var(--pressed)"
                            />
                            <YAxis
                                width={scaleWidth}
                                domain={[0, marks[marks.length - 1]]}
                                ticks={marks}
                                interval={0}
                                tickFormatter={formatNumber}
                                tickLine={false}
                                axisLine={false}
                                tick={axisTick}
                                tickMargin={10}
                            />
                            {/* The first and last bars sit at the ends of the scale. */}
                            <XAxis
                                dataKey="label"
                                scale="point"
                                padding={{ left: 19, right: 21 }}
                                tickLine={false}
                                axisLine={false}
                                tick={axisTick}
                                tickMargin={5}
                                height={32}
                            />
                            <Tooltip
                                cursor={false}
                                content={props => <TrendTooltip {...props} />}
                            />
                            <Bar
                                dataKey="visits"
                                fill="var(--chart-2)"
                                radius={[6, 6, 0, 0]}
                                barSize={bars.length > 12 ? 16 : 32}
                                isAnimationActive={false}
                            />
                        </BarChart>
                    </div>
                    <table className="sr-only">
                        <caption>Completed visits by period</caption>
                        <thead>
                            <tr>
                                <th scope="col">Period</th>
                                <th scope="col">Dates</th>
                                <th scope="col">Completed visits</th>
                            </tr>
                        </thead>
                        <tbody>
                            {bars.map(bar => (
                                <tr key={bar.key}>
                                    <th scope="row">{bar.label}</th>
                                    <td>{bar.span}</td>
                                    <td>{formatNumber(bar.visits)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </>
            )}
        </DashboardPanel>
    );
}
