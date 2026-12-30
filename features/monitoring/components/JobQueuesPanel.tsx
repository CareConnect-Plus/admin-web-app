"use client";

import * as React from "react";

import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ResetIcon } from "@/features/audit/icons";
import { isQueueCritical } from "@/features/monitoring/lib/health";
import type { JobQueue } from "@/features/monitoring/types";
import { Can } from "@/features/permissions/components/Can";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The Figma's columns: 440px (less on narrow windows), four equal ones, then 119px. */
const COLUMNS = [
    { header: "Queue Name", className: "w-60 xl:w-110" },
    { header: "Pending" },
    { header: "Processing" },
    { header: "Completed" },
    { header: "Failed" },
    { header: "Status", className: "w-29.75" },
];

/** Every background job queue, and a retry for the jobs that failed. */
export function JobQueuesPanel({
    queues,
    maxFailedJobs,
    onRetryFailed,
}: {
    queues: readonly JobQueue[];
    maxFailedJobs: number;
    onRetryFailed: () => void;
}) {
    const titleId = React.useId();
    const titleRef = React.useRef<HTMLHeadingElement>(null);
    const hasFailed = queues.some(queue => queue.failed > 0);

    const retry = (
        <Button
            variant="secondary"
            size="lg"
            className="gap-2 px-3 font-semibold"
            onClick={() => {
                onRetryFailed();
                // The button is swapped for its disabled form, so keep focus here.
                titleRef.current?.focus();
            }}
        >
            <ResetIcon data-icon="inline-start" className="size-5" />
            Retry failed
        </Button>
    );

    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex flex-col gap-5 overflow-hidden rounded-xl border pt-4.75 shadow-xs"
        >
            <div className="flex items-center justify-between gap-4 px-5.75">
                <div className="flex min-w-0 flex-col gap-2">
                    <h2
                        id={titleId}
                        ref={titleRef}
                        tabIndex={-1}
                        className="text-foreground text-lg leading-[normal] font-semibold"
                    >
                        Background Job Queue Status
                    </h2>
                    <p className="text-muted-foreground text-sm leading-[normal]">
                        Live worker queue throughput and failed job counts
                    </p>
                </div>
                <Can permission="PLATFORM_MONITORING.write">
                    {hasFailed ? (
                        retry
                    ) : (
                        <DisabledReason reason="No failed jobs">
                            {retry}
                        </DisabledReason>
                    )}
                </Can>
            </div>
            <div
                role="region"
                aria-labelledby={titleId}
                // A region that scrolls sideways must be reachable by keyboard.
                // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                tabIndex={0}
                className="focus-ring-inset overflow-x-auto"
            >
                <table className="w-full min-w-208 table-fixed border-collapse text-left text-base leading-[normal] xl:min-w-250">
                    <caption className="sr-only">
                        Background Job Queue Status
                    </caption>
                    <thead>
                        <tr className="border-border bg-muted border-b">
                            {COLUMNS.map(({ header, className }) => (
                                <th
                                    key={header}
                                    scope="col"
                                    className={cn(
                                        "text-muted-foreground h-11 px-5.75 text-sm font-medium",
                                        className,
                                    )}
                                >
                                    {header}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {queues.length === 0 && (
                            <tr>
                                <td
                                    colSpan={COLUMNS.length}
                                    className="text-muted-foreground h-18 px-5.75 text-sm"
                                >
                                    No job queues to show
                                </td>
                            </tr>
                        )}
                        {queues.map(queue => (
                            <tr
                                key={queue.id}
                                className="border-border hover:bg-muted text-foreground h-18 border-b transition-colors last:border-b-0 [&>td]:px-5.75"
                            >
                                <th scope="row" className="px-5.75 font-medium">
                                    {queue.name}
                                </th>
                                <td>{formatNumber(queue.pending)}</td>
                                <td>{formatNumber(queue.processing)}</td>
                                <td>{formatNumber(queue.completed)}</td>
                                <td>{formatNumber(queue.failed)}</td>
                                <td>
                                    {isQueueCritical(queue, maxFailedJobs) ? (
                                        <Badge
                                            tone="danger"
                                            dot
                                            className="font-semibold"
                                        >
                                            Critical
                                        </Badge>
                                    ) : (
                                        <Badge
                                            tone="success"
                                            dot
                                            className="font-semibold"
                                        >
                                            Healthy
                                        </Badge>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
