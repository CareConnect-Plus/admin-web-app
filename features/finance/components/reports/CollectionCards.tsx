"use client";

import * as React from "react";

import type { CollectionReport } from "@/features/finance/types";
import { formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A white card with an h2 and a line under it, as on the collection report. */
function Card({
    title,
    description,
    children,
}: {
    title: string;
    description: string;
    children: React.ReactNode;
}) {
    const titleId = React.useId();
    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex flex-col gap-6 rounded-xl border p-5 shadow-sm"
        >
            <div className="flex flex-col gap-1">
                <h2
                    id={titleId}
                    className="text-foreground text-lg font-semibold"
                >
                    {title}
                </h2>
                <p className="text-muted-foreground text-sm">{description}</p>
            </div>
            {children}
        </section>
    );
}

const share = (part: number, whole: number) => (whole > 0 ? part / whole : 0);

/**
 * How the attempts ended: one split bar, then a card for each outcome. These
 * are counts, not amounts. The words and figures carry the meaning; the
 * colours repeat them.
 */
export function CollectionOutcomeCard({
    report,
}: {
    report: CollectionReport;
}) {
    const outcomes = [
        {
            label: "Successful",
            count: report.successful,
            color: "bg-success",
        },
        { label: "Failed", count: report.failed, color: "bg-danger" },
        { label: "Pending", count: report.pending, color: "bg-warning" },
    ];
    const total = outcomes.reduce((sum, { count }) => sum + count, 0);

    return (
        <Card
            title="Collection Outcome Split"
            description="How the collection attempts ended"
        >
            <div
                aria-hidden="true"
                className="bg-skeleton flex h-2 w-full gap-0.5 overflow-hidden rounded-full"
            >
                {outcomes
                    .filter(({ count }) => count > 0)
                    .map(({ label, count, color }) => (
                        <span
                            key={label}
                            className={cn("h-full rounded-full", color)}
                            style={{ flexGrow: count }}
                        />
                    ))}
            </div>
            <dl className="grid gap-4 sm:grid-cols-3">
                {outcomes.map(({ label, count, color }) => (
                    <div
                        key={label}
                        className="border-border flex flex-col gap-3 rounded-xl border p-4"
                    >
                        <dt className="text-foreground flex items-center gap-2 text-base">
                            <span
                                aria-hidden="true"
                                className={cn("size-2 rounded-full", color)}
                            />
                            {label}
                        </dt>
                        <dd className="text-foreground text-metric font-bold tabular-nums">
                            {formatNumber(count)}
                        </dd>
                        <dd className="text-muted-foreground text-sm tabular-nums">
                            {`${formatPercent(share(count, total), 1)} of attempts`}
                        </dd>
                    </div>
                ))}
            </dl>
        </Card>
    );
}

/** Why attempts failed, most common first, each with its share. */
export function FailureReasonsCard({ report }: { report: CollectionReport }) {
    const reasons = report.failureReasons.toSorted((a, b) => b.count - a.count);
    const total = reasons.reduce((sum, { count }) => sum + count, 0);
    return (
        <Card
            title="Failure Reasons Breakdown"
            description="Why collections failed, most common first"
        >
            {reasons.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    No failed debits in this period.
                </p>
            ) : (
                <ul className="flex flex-col gap-5">
                    {reasons.map(({ reason, count }, index) => {
                        const part = share(count, total);
                        return (
                            <li key={index} className="flex flex-col gap-2">
                                <span className="text-foreground flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm font-semibold">
                                    <span>{reason || "No reason given"}</span>
                                    <span className="tabular-nums">
                                        {formatNumber(count)}{" "}
                                        <span className="font-normal">
                                            ({formatPercent(part)})
                                        </span>
                                    </span>
                                </span>
                                <span
                                    aria-hidden="true"
                                    className="bg-skeleton h-2 w-full overflow-hidden rounded-full"
                                >
                                    <span
                                        className="bg-chart-1 block h-full rounded-full"
                                        style={{ width: `${part * 100}%` }}
                                    />
                                </span>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Card>
    );
}
