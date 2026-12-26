"use client";

import { Pie, PieChart } from "recharts";

import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export type DonutSegment = {
    label: string;
    value: number;
    /** What the legend shows for the value, such as "24 (63.2%)". Defaults to the number. */
    valueText?: string;
    /** `accent` is the share that matters (brand orange), `track` the rest (grey). */
    tone: "accent" | "track";
};

/*
 * The chart tokens are not designed yet (docs/design.md, feature 31), so the
 * ring uses the brand accent and the skeleton grey, as the Figma does. The
 * ring is decoration: the legend beside it carries every value in text.
 */
const FILL: Record<DonutSegment["tone"], string> = {
    accent: "var(--brand-accent)",
    track: "var(--skeleton)",
};

const DOT: Record<DonutSegment["tone"], string> = {
    accent: "bg-brand-accent",
    track: "bg-skeleton",
};

const SIZE = 160;
const RING = 20;

type DonutChartProps = {
    segments: DonutSegment[];
    /** Names the legend list, such as "Visit cap usage". */
    label: string;
    className?: string;
};

/** A 160px ring that fills clockwise from 12 o'clock, with its legend on the right. */
export function DonutChart({ segments, label, className }: DonutChartProps) {
    const data = segments.map(segment => ({
        name: segment.label,
        value: segment.value,
        fill: FILL[segment.tone],
    }));

    return (
        <div
            className={cn("flex items-center justify-between gap-6", className)}
        >
            <div aria-hidden="true" className="size-40 shrink-0">
                <PieChart
                    width={SIZE}
                    height={SIZE}
                    accessibilityLayer={false}
                    margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
                >
                    <Pie
                        data={data}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        startAngle={90}
                        endAngle={-270}
                        innerRadius={SIZE / 2 - RING}
                        outerRadius={SIZE / 2}
                        stroke="none"
                        rootTabIndex={-1}
                        isAnimationActive="auto"
                    />
                </PieChart>
            </div>
            <dl aria-label={label} className="flex flex-col gap-4">
                {segments.map(segment => (
                    <div
                        key={segment.label}
                        className="flex items-center justify-between gap-4"
                    >
                        <dt className="text-muted-foreground flex items-center gap-2.5 text-base">
                            <span
                                aria-hidden="true"
                                className={cn(
                                    "size-3 shrink-0 rounded-full",
                                    DOT[segment.tone],
                                )}
                            />
                            {segment.label}
                        </dt>
                        <dd className="text-muted-foreground text-base font-medium tabular-nums">
                            {segment.valueText ?? formatNumber(segment.value)}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}
