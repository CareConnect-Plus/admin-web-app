"use client";

import * as React from "react";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { StarIcon } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { styleOf } from "@/features/patients/patientLabels";
import { cn } from "@/lib/utils";

/** A status's words and tone, keyed by the wire value. */
export type StatusStyle = { label: string; tone: BadgeTone };

/**
 * A status badge with its dot, as in every report table. A status this app
 * does not know shows its own words on a neutral badge.
 */
export function StatusBadge<S extends string>({
    status,
    styles,
}: {
    status: string | null;
    styles: Record<S, StatusStyle>;
}) {
    if (status === null) return <Dash />;
    const style = styleOf(styles, status);
    return (
        <Badge tone={style.tone} dot>
            {style.label}
        </Badge>
    );
}

/** "–" for a value that does not exist, read as `label` by screen readers. */
export function Dash({ label = "Not available" }: { label?: string }) {
    return (
        <>
            <span aria-hidden="true">–</span>
            <span className="sr-only">{label}</span>
        </>
    );
}

/**
 * A row of headline figures (a description list, so each label and figure
 * are announced together). Three across or four across, as in the Figma.
 */
export function FigureGroup({
    columns = 3,
    children,
}: {
    columns?: 3 | 4;
    children: React.ReactNode;
}) {
    return (
        <dl
            className={cn(
                "grid gap-6 sm:grid-cols-2",
                columns === 3 ? "lg:grid-cols-3" : "xl:grid-cols-4",
            )}
        >
            {children}
        </dl>
    );
}

/**
 * One headline figure with a supporting line. Like `MetricCard`, but the
 * figure is already formatted, so a report can show "14.1 hrs" or "4.1 ★".
 */
export function FigureCard({
    label,
    figure,
    hint,
}: {
    label: string;
    figure: React.ReactNode;
    hint?: React.ReactNode;
}) {
    return (
        <div className="border-border bg-card flex flex-col gap-2 rounded-xl border p-5 shadow-sm">
            <dt className="text-muted-foreground text-sm font-medium">
                {label}
            </dt>
            <dd className="text-foreground text-metric font-bold tabular-nums">
                {figure}
            </dd>
            {hint && <dd className="text-muted-foreground text-sm">{hint}</dd>}
        </div>
    );
}

/** Avatar beside a name and a muted second line, as in the carer columns. */
export function PersonCell({
    name,
    detail,
    avatarUrl,
}: {
    name: string;
    detail?: string;
    avatarUrl?: string | null;
}) {
    return (
        <span className="flex items-center gap-3">
            <Avatar name={name} src={avatarUrl ?? null} size="md" decorative />
            <span className="flex min-w-0 flex-col">
                <span className="text-foreground whitespace-nowrap">
                    {name}
                </span>
                {detail && (
                    <span className="text-muted-foreground whitespace-nowrap">
                        {detail}
                    </span>
                )}
            </span>
        </span>
    );
}

/** A name over a muted second line, without an avatar (patients). */
export function TwoLineCell({
    primary,
    secondary,
}: {
    primary: React.ReactNode;
    secondary: React.ReactNode;
}) {
    return (
        <span className="flex min-w-0 flex-col">
            <span className="text-foreground whitespace-nowrap">{primary}</span>
            <span className="text-muted-foreground whitespace-nowrap">
                {secondary}
            </span>
        </span>
    );
}

/**
 * Five stars filled to `value`, halves included (2.7 shows two and a half).
 * Decorative: the number beside the stars carries the rating.
 */
export function Stars({ value }: { value: number }) {
    return (
        <span aria-hidden="true" className="flex items-center gap-1">
            {[0, 1, 2, 3, 4].map(index => {
                const fill = Math.max(0, Math.min(1, value - index));
                // Below a quarter shows empty, above three quarters shows full.
                const shown = fill < 0.25 ? 0 : fill > 0.75 ? 1 : 0.5;
                return (
                    <span key={index} className="relative size-5">
                        <StarIcon className="fill-rating-track text-rating-track absolute inset-0 size-5" />
                        {shown > 0 && (
                            <span
                                className="absolute inset-y-0 left-0 overflow-hidden"
                                style={{ width: `${shown * 100}%` }}
                            >
                                <StarIcon className="fill-rating text-rating size-5" />
                            </span>
                        )}
                    </span>
                );
            })}
        </span>
    );
}

/** The labelled filter row card at the top of a report. */
export function FilterBar({ children }: { children: React.ReactNode }) {
    return (
        <div className="border-border bg-card flex flex-wrap items-end justify-between gap-x-8 gap-y-5 rounded-xl border px-6 py-4 shadow-sm">
            {children}
        </div>
    );
}

/** The grey track with white pill choices, for a filter (not a tab panel). */
export function SegmentedControl<V extends string>({
    label,
    value,
    options,
    onChange,
    after,
    hideLabel = false,
}: {
    label: string;
    /** Keeps the label for screen readers only, as over the ratings table. */
    hideLabel?: boolean;
    value: V;
    options: readonly { value: V; label: string }[];
    onChange: (value: V) => void;
    /** Shown beside the control, such as the custom date picker. */
    after?: React.ReactNode;
}) {
    const labelId = React.useId();

    return (
        <div className="flex min-w-0 flex-col gap-2">
            <span
                id={labelId}
                className={cn(
                    "text-foreground text-sm font-medium",
                    hideLabel && "sr-only",
                )}
            >
                {label}
            </span>
            <div className="flex flex-wrap items-center gap-3">
                <ToggleGroup
                    aria-labelledby={labelId}
                    value={[value]}
                    onValueChange={next => {
                        // Pressing the chosen option again keeps it chosen.
                        if (next.length > 0) onChange(next[0] as V);
                    }}
                    className="bg-muted border-border inline-flex h-11 max-w-full items-center gap-1 overflow-x-auto rounded-lg border p-1"
                >
                    {options.map(option => (
                        <Toggle
                            key={option.value}
                            value={option.value}
                            className={cn(
                                "text-muted-foreground focus-ring hover:text-foreground inline-flex h-full items-center rounded-md border border-transparent px-3 text-sm font-semibold whitespace-nowrap transition-colors",
                                "data-pressed:border-border data-pressed:bg-background data-pressed:text-foreground data-pressed:shadow-xs",
                            )}
                        >
                            {option.label}
                        </Toggle>
                    ))}
                </ToggleGroup>
                {after}
            </div>
        </div>
    );
}

/** A labelled select at the right of the filter bar, 229px wide as in Figma. */
export function FilterSelect<V extends string>({
    label,
    value,
    options,
    onChange,
    className,
}: {
    label: string;
    value: V;
    options: readonly { value: V; label: string }[];
    onChange: (value: V) => void;
    className?: string;
}) {
    const labelId = React.useId();
    const labelOf = (v: unknown) =>
        options.find(option => option.value === v)?.label ?? "";

    return (
        <div
            className={cn(
                "flex w-full min-w-0 flex-col gap-2 sm:w-57",
                className,
            )}
        >
            <span id={labelId} className="text-foreground text-sm font-medium">
                {label}
            </span>
            <Select
                value={value}
                onValueChange={next => {
                    if (typeof next === "string") onChange(next as V);
                }}
            >
                <SelectTrigger aria-labelledby={labelId} className="h-11">
                    <SelectValue>{labelOf}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                    {options.map(option => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}
