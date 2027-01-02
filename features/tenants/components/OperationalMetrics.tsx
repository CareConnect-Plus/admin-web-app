import type * as React from "react";

import { missing } from "@/features/billing/components/rateColumns";
import { DetailCard } from "@/features/tenants/components/TenantBits";
import { TrendUpIcon } from "@/features/tenants/icons";
import { visitChange } from "@/features/tenants/tenantLabels";
import type { TenantUsage } from "@/features/tenants/types";
import { formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

type Usage = { [Key in keyof TenantUsage]?: TenantUsage[Key] | null };

/** Under a count the API did not send. */
const NO_COUNT = "Current number not available";

/**
 * Patients and carers against the plan's limits, and today's visits. Shared by a
 * tenant's Overview (spec 0029) and the organisation profile (spec 0032), whose
 * endpoint may leave the counts out: a missing count shows a dash, never a 0.
 */
export function OperationalMetrics({
    usage,
    planName,
}: {
    usage: Usage;
    planName: string | null;
}) {
    const slots =
        usage.maxPatients == null
            ? "No patient limit"
            : usage.activePatients == null
              ? null
              : `${left(usage.maxPatients, usage.activePatients)} slots remaining`;

    return (
        <DetailCard title="Operational Metrics">
            <dl className="flex flex-col gap-6">
                <MetricTile
                    label="Active patients"
                    value={usage.activePatients}
                    limit={usage.maxPatients}
                    hint={
                        slots === null
                            ? NO_COUNT
                            : planName
                              ? `${slots} on ${planName}`
                              : slots
                    }
                />
                <MetricTile
                    label="Active carers"
                    value={usage.activeCarers}
                    limit={usage.maxCarers}
                    hint={
                        usage.maxCarers == null
                            ? "No carer limit"
                            : usage.activeCarers == null
                              ? NO_COUNT
                              : `${left(usage.maxCarers, usage.activeCarers)} carer seats available`
                    }
                />
                <MetricTile
                    label="Visits today"
                    value={usage.visitsToday}
                    unit="visits"
                    hint={<VisitTrend usage={usage} />}
                />
            </dl>
        </DetailCard>
    );
}

/** Never below 0: a limit can be lowered under what is in use. */
const left = (limit: number, used: number) =>
    formatNumber(Math.max(0, limit - used));

function MetricTile({
    label,
    value,
    limit = null,
    unit,
    hint,
}: {
    label: string;
    value: number | null | undefined;
    limit?: number | null;
    unit?: string;
    hint: React.ReactNode;
}) {
    return (
        <div className="bg-muted flex flex-col gap-2 rounded-xl p-5 shadow-xs">
            <dt className="text-muted-foreground text-base leading-[normal] font-medium">
                {label}
            </dt>
            <dd className="flex items-end gap-1">
                <span className="text-foreground text-[2rem] leading-[normal] font-bold">
                    {value == null ? missing : formatNumber(value)}
                </span>
                <span className="text-muted-foreground pb-2 text-sm leading-[normal] font-medium">
                    {limit == null ? (
                        unit
                    ) : (
                        <>
                            <span aria-hidden="true">
                                /{formatNumber(limit)}
                            </span>
                            <span className="sr-only">
                                of {formatNumber(limit)}
                            </span>
                        </>
                    )}
                </span>
            </dd>
            <dd className="text-muted-foreground text-sm leading-[normal]">
                {hint}
            </dd>
        </div>
    );
}

function VisitTrend({ usage }: { usage: Usage }) {
    if (usage.visitsToday == null || usage.visitsYesterday == null)
        return NO_COUNT;
    if (usage.visitsToday === 0) return "No daily visits recorded yet";
    const change = visitChange(usage.visitsToday, usage.visitsYesterday);
    if (change === null) return "No visits yesterday";
    const down = change < 0;
    return (
        <span className="flex items-center gap-2.5">
            <span
                className={cn(
                    "flex items-center gap-1 font-medium",
                    down ? "text-danger" : "text-success",
                )}
            >
                <TrendUpIcon className={cn(down && "-scale-y-100")} />
                {down ? "−" : "+"}
                {formatPercent(Math.abs(change), 1)}
            </span>
            vs. yesterday
        </span>
    );
}
