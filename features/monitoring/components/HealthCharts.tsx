"use client";

import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Line,
    LineChart,
    ReferenceLine,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import { EmptyState } from "@/components/patterns/states";
import { HealthPanel } from "@/features/monitoring/components/HealthPanel";
import {
    chartMarks,
    errorBars,
    isAlone,
    msText,
    percentText,
    responsePoints,
    timeMarks,
    type ErrorBar,
    type ResponsePoint,
} from "@/features/monitoring/lib/health";
import type { HealthPoint } from "@/features/monitoring/types";
import { ChartUpSolidIcon } from "@/features/metrics/icons";
import { Dash } from "@/features/reports/components/ReportBits";
import { formatHour, formatNumber, formatTime } from "@/lib/format";

/** The Figma's chart box: the scale runs from y 9 to y 208 of 240. */
const HEIGHT = 240;
const MARGIN = { top: 9, right: 0, bottom: 0, left: 0 };
const TIME_AXIS_HEIGHT = 32;
/** 40px of labels and an 8px gap. */
const SCALE_WIDTH = 48;
const axisTick = { fill: "var(--muted-foreground)", fontSize: 12 };

const scaleProps = (marks: number[], format: (value: number) => string) => ({
    width: SCALE_WIDTH,
    domain: [0, marks[marks.length - 1]],
    ticks: marks,
    interval: 0 as const,
    tickFormatter: format,
    tickLine: false,
    axisLine: false,
    tick: axisTick,
    // Recharts adds its own 6px for the hidden tick line.
    tickMargin: 2,
});

const thresholdProps = (value: number, text: string) => ({
    y: value,
    stroke: "var(--meter-danger)",
    strokeWidth: 1.5,
    strokeDasharray: "8 8",
    strokeLinecap: "round" as const,
    label: {
        value: `Threshold ${text}`,
        position: "insideBottomRight" as const,
        offset: 8,
        dx: 8,
        fill: "var(--danger)",
        fontSize: 12,
        fontWeight: 500,
    },
});

function ChartTip({ title, text }: { title: string; text: string }) {
    return (
        <div className="bg-tooltip text-tooltip-foreground flex flex-col gap-1 rounded-lg px-3 py-2.5 text-xs shadow-lg">
            <p className="font-medium">{title}</p>
            <p>{text}</p>
        </div>
    );
}

function NoReadings() {
    return (
        <EmptyState
            size="panel"
            icon={ChartUpSolidIcon}
            title="No readings yet"
            text="Readings from the last 24 hours will appear here."
            className="min-h-60"
        />
    );
}

/**
 * The first label starts at the scale and the last ends at the chart's edge.
 * A single label sits under its reading.
 */
function TimeTick({
    x,
    y,
    index = 0,
    last,
    payload,
}: {
    x?: number | string;
    y?: number | string;
    index?: number;
    last: number;
    payload?: { value: number };
}) {
    const atEdge = index === 0 ? "start" : index === last ? "end" : "middle";
    const anchor = last === 0 ? "middle" : atEdge;
    return (
        <text x={x} y={y} dy="0.71em" textAnchor={anchor} {...axisTick}>
            {payload && formatHour(new Date(payload.value))}
        </text>
    );
}

/** Response time over the last 24 hours, against its limit. */
export function ResponseTimePanel({
    series,
    averageResponseMs,
    maxResponseMs,
}: {
    series: readonly HealthPoint[];
    /** The server's average, which decides the status. */
    averageResponseMs: number | null;
    maxResponseMs: number;
}) {
    const points = responsePoints(series);
    const times = timeMarks(series);
    const slow =
        averageResponseMs !== null && averageResponseMs > maxResponseMs;
    const highest = Math.max(
        maxResponseMs * 1.1,
        ...points.map(point => point.responseMs ?? 0),
    );

    return (
        <HealthPanel
            title="API response time"
            figure={
                averageResponseMs === null ? (
                    <Dash />
                ) : (
                    msText(averageResponseMs)
                )
            }
            status={
                averageResponseMs === null
                    ? undefined
                    : slow
                      ? { tone: "danger", label: "Critical" }
                      : { tone: "success", label: "Healthy" }
            }
            description="Average across all requests since measuring began"
        >
            {points.every(point => point.responseMs === null) ? (
                <NoReadings />
            ) : (
                <>
                    {/* The picture is for sighted readers; the table below carries the values. */}
                    <div aria-hidden="true" className="w-full">
                        <LineChart
                            responsive
                            style={{ width: "100%", height: HEIGHT }}
                            data={points}
                            margin={MARGIN}
                            accessibilityLayer={false}
                        >
                            <CartesianGrid
                                vertical={false}
                                stroke="var(--pressed)"
                            />
                            <YAxis
                                {...scaleProps(
                                    chartMarks(highest, 3),
                                    formatNumber,
                                )}
                            />
                            <XAxis
                                dataKey="at"
                                type="number"
                                domain={["dataMin", "dataMax"]}
                                ticks={times}
                                interval={0}
                                tickLine={false}
                                axisLine={false}
                                tickMargin={9}
                                height={TIME_AXIS_HEIGHT}
                                tick={props => (
                                    <TimeTick
                                        {...props}
                                        last={times.length - 1}
                                    />
                                )}
                            />
                            <Tooltip
                                cursor={{ stroke: "var(--border)" }}
                                content={({ active, payload }) => {
                                    const point = payload?.[0]?.payload as
                                        ResponsePoint | undefined;
                                    if (!active || point?.responseMs == null)
                                        return null;
                                    return (
                                        <ChartTip
                                            title={formatTime(
                                                new Date(point.at),
                                            )}
                                            text={`${msText(point.responseMs)} average response`}
                                        />
                                    );
                                }}
                            />
                            <ReferenceLine
                                {...thresholdProps(
                                    maxResponseMs,
                                    msText(maxResponseMs),
                                )}
                            />
                            <Line
                                dataKey="responseMs"
                                type="linear"
                                stroke={
                                    slow
                                        ? "var(--meter-danger)"
                                        : "var(--chart-2)"
                                }
                                strokeWidth={2}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                dot={({ cx, cy, index, stroke }) => (
                                    <circle
                                        key={index}
                                        cx={cx}
                                        cy={cy}
                                        // Drawn only where there is no line.
                                        r={isAlone(points, index) ? 4 : 0}
                                        fill={stroke}
                                    />
                                )}
                                activeDot={{ r: 4 }}
                                isAnimationActive={false}
                            />
                        </LineChart>
                    </div>
                    {/* On the table itself, sr-only would not limit its height. */}
                    <div className="sr-only">
                        <table>
                            <caption>
                                Average response time by time of day, threshold{" "}
                                {msText(maxResponseMs)}
                            </caption>
                            <thead>
                                <tr>
                                    <th scope="col">Time</th>
                                    <th scope="col">Average response</th>
                                </tr>
                            </thead>
                            <tbody>
                                {points.map(point => (
                                    <tr key={point.at}>
                                        <th scope="row">
                                            {formatTime(new Date(point.at))}
                                        </th>
                                        <td>
                                            {point.responseMs === null ? (
                                                <Dash />
                                            ) : (
                                                msText(point.responseMs)
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </HealthPanel>
    );
}

/** The share of requests that failed over the last 24 hours, against its limit. */
export function ErrorRatePanel({
    series,
    errorRatePercent,
    maxErrorRatePercent,
}: {
    series: readonly HealthPoint[];
    errorRatePercent: number | null;
    maxErrorRatePercent: number;
}) {
    const bars = errorBars(series);
    const isAbove = (rate: number | null) =>
        rate !== null && rate > maxErrorRatePercent;
    const highest = Math.max(
        // Leaves room for the threshold's label above its line.
        maxErrorRatePercent * 1.2,
        ...bars.map(bar => bar.errorRatePercent ?? 0),
    );
    const marks = chartMarks(highest, 4);

    return (
        <HealthPanel
            title="Error rate"
            figure={
                errorRatePercent === null ? (
                    <Dash />
                ) : (
                    percentText(errorRatePercent, 1)
                )
            }
            status={
                errorRatePercent === null
                    ? undefined
                    : isAbove(errorRatePercent)
                      ? { tone: "danger", label: "Above threshold" }
                      : { tone: "success", label: "Within threshold" }
            }
            description="Rolling 24hour error rate"
        >
            {bars.every(bar => bar.errorRatePercent === null) ? (
                <NoReadings />
            ) : (
                <>
                    <div aria-hidden="true" className="w-full">
                        <BarChart
                            responsive
                            style={{ width: "100%", height: HEIGHT }}
                            data={bars}
                            margin={MARGIN}
                            accessibilityLayer={false}
                        >
                            <CartesianGrid
                                vertical={false}
                                stroke="var(--pressed)"
                            />
                            <YAxis
                                {...scaleProps(marks, value =>
                                    value === 0 ? "0%" : percentText(value, 1),
                                )}
                            />
                            {/* Room at the ends for half a label, such as 12:10PM. */}
                            <XAxis
                                dataKey="key"
                                tickFormatter={key =>
                                    formatHour(new Date(Number(key)))
                                }
                                scale="point"
                                padding={{ left: 24, right: 24 }}
                                interval={0}
                                tickLine={false}
                                axisLine={false}
                                tick={axisTick}
                                tickMargin={9}
                                height={TIME_AXIS_HEIGHT}
                            />
                            <Tooltip
                                cursor={false}
                                content={({ active, payload }) => {
                                    const bar = payload?.[0]?.payload as
                                        ErrorBar | undefined;
                                    if (
                                        !active ||
                                        bar?.errorRatePercent == null
                                    )
                                        return null;
                                    return (
                                        <ChartTip
                                            title={`Around ${bar.label}`}
                                            text={`${percentText(bar.errorRatePercent)} of requests failed`}
                                        />
                                    );
                                }}
                            />
                            <Bar
                                dataKey="errorRatePercent"
                                radius={[6, 6, 0, 0]}
                                barSize={32}
                                isAnimationActive={false}
                            >
                                {bars.map(bar => (
                                    <Cell
                                        key={bar.key}
                                        fill={
                                            isAbove(bar.errorRatePercent)
                                                ? "var(--meter-danger)"
                                                : "var(--chart-2)"
                                        }
                                    />
                                ))}
                            </Bar>
                            <ReferenceLine
                                {...thresholdProps(
                                    maxErrorRatePercent,
                                    percentText(maxErrorRatePercent),
                                )}
                            />
                        </BarChart>
                    </div>
                    <div className="sr-only">
                        <table>
                            <caption>
                                Error rate by time of day, threshold{" "}
                                {percentText(maxErrorRatePercent)}
                            </caption>
                            <thead>
                                <tr>
                                    <th scope="col">Time</th>
                                    <th scope="col">Error rate</th>
                                </tr>
                            </thead>
                            <tbody>
                                {bars.map(bar => (
                                    <tr key={bar.key}>
                                        <th scope="row">{bar.label}</th>
                                        <td>
                                            {bar.errorRatePercent === null ? (
                                                <Dash />
                                            ) : (
                                                percentText(
                                                    bar.errorRatePercent,
                                                )
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </HealthPanel>
    );
}
