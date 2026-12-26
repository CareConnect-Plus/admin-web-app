"use client";

import * as React from "react";

import {
    FAILURE_REASON_LABEL,
    type CollectionReport,
} from "@/features/finance/stubs/reports";
import { formatMoney, formatPercent } from "@/lib/format";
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
 * Successful against failed volume: one split bar, then a card for each
 * side. The words and figures carry the meaning; the colours repeat them.
 */
export function CollectionOutcomeCard({
    report,
}: {
    report: CollectionReport;
}) {
    const total = report.successful + report.failed;
    const outcomes = [
        {
            label: "Successful",
            amount: report.successful,
            dot: "bg-success",
        },
        { label: "Failed", amount: report.failed, dot: "bg-danger" },
    ];
    const successShare = share(report.successful, total);

    return (
        <Card
            title="Collection Outcome Split"
            description="Volume distribution"
        >
            <div
                aria-hidden="true"
                className="bg-skeleton flex h-2 w-full gap-0.5 overflow-hidden rounded-full"
            >
                <span
                    className="bg-success h-full rounded-full"
                    style={{ width: `${successShare * 100}%` }}
                />
                <span className="bg-danger h-full flex-1 rounded-full" />
            </div>
            <dl className="grid gap-6 sm:grid-cols-2">
                {outcomes.map(outcome => (
                    <div
                        key={outcome.label}
                        className="border-border flex flex-col gap-3 rounded-xl border p-5"
                    >
                        <dt className="text-foreground flex items-center gap-2 text-base">
                            <span
                                aria-hidden="true"
                                className={cn(
                                    "size-2 rounded-full",
                                    outcome.dot,
                                )}
                            />
                            {outcome.label}
                        </dt>
                        <dd className="text-foreground text-metric font-bold tabular-nums">
                            {formatPercent(share(outcome.amount, total), 1)}
                        </dd>
                        <dd className="text-muted-foreground text-sm tabular-nums">
                            {formatMoney(outcome.amount)}
                        </dd>
                    </div>
                ))}
            </dl>
        </Card>
    );
}

/** Failed volume by cause, largest first, each with its share of the failures. */
export function FailureReasonsCard({ report }: { report: CollectionReport }) {
    return (
        <Card
            title="Failure Reasons Breakdown"
            description="Causes of uncollected debits ranked by NGN impact"
        >
            {report.reasons.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    No failed debits in this period.
                </p>
            ) : (
                <ul className="flex flex-col gap-5">
                    {report.reasons.map(item => {
                        const part = share(item.amount, report.failed);
                        return (
                            <li
                                key={item.reason}
                                className="flex flex-col gap-2"
                            >
                                <span className="text-foreground flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm font-semibold">
                                    <span>
                                        {FAILURE_REASON_LABEL[item.reason]}
                                    </span>
                                    <span className="tabular-nums">
                                        {formatMoney(item.amount)}{" "}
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
