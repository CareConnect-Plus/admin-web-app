"use client";

import { notFound } from "next/navigation";
import { ArrowRightIcon } from "lucide-react";

import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import {
    clinicalBreadcrumb,
    comingSoon,
} from "@/features/clinical/components/ClinicalBits";
import { EWS_STATUS } from "@/features/clinical/components/clinicalStatus";
import { findEwsRecord, type EwsRecord } from "@/features/clinical/stubs/ews";
import { NotYet, StatusBadge } from "@/features/finance/components/FinanceBits";
import { formatDate, formatDateTime, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const BREADCRUMB = clinicalBreadcrumb(
    { label: "EWS/NEWS2", href: "/clinical/ews" },
    "EWS/NEWS2 detail",
);

/** "8 Dec 2026 · 10:20", a reading time in the trend and history. */
const shortTime = (at: string) => `${formatDate(at)} · ${formatTime(at)}`;

/**
 * One patient's NEWS2 (spec 0011): the latest score, its trend, the score
 * history and how the latest total breaks down. Read only. UI only.
 */
export function EwsDetailScreen({ patientId }: { patientId: string }) {
    const record = findEwsRecord(patientId); // STUB: becomes the EWS detail query
    if (!record) notFound();

    const latest = record.history[0];
    const total = record.components.reduce((sum, c) => sum + c.points, 0);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={record.patient.name}
                titleAddon={
                    <StatusBadge
                        status={record.alertStatus}
                        styles={EWS_STATUS}
                    />
                }
                description={`${record.patient.code} · Active patient`}
                breadcrumb={BREADCRUMB}
                actions={
                    <Button
                        size="lg"
                        onClick={() => comingSoon("The patient record")}
                    >
                        Open patient record
                        <ArrowRightIcon
                            data-icon="inline-end"
                            aria-hidden="true"
                        />
                    </Button>
                }
            />

            <section
                aria-label="Latest reading"
                className="border-border bg-card rounded-xl border px-4 py-4 shadow-sm"
            >
                <DetailGrid
                    columns={3}
                    items={[
                        {
                            label: "Latest NEWS2",
                            value:
                                record.latestScore === null ? (
                                    <NotYet label="No recent score" />
                                ) : (
                                    String(record.latestScore)
                                ),
                        },
                        {
                            label: "Latest reading",
                            value: formatDateTime(record.lastReadingAt),
                        },
                        { label: "Visit reference", value: record.visitRef },
                    ]}
                />
            </section>

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard
                        title="Score trend"
                        description="Last 3 readings · oldest to newest"
                    >
                        <TrendBars record={record} />
                    </SectionCard>

                    <SectionCard title="Score history">
                        <table className="w-full text-left">
                            <caption className="sr-only">
                                NEWS2 scores, newest first
                            </caption>
                            <thead className="border-border text-muted-foreground border-y text-sm">
                                <tr>
                                    <th
                                        scope="col"
                                        className="py-3 font-normal"
                                    >
                                        Date
                                    </th>
                                    <th
                                        scope="col"
                                        className="py-3 font-normal"
                                    >
                                        NEWS2
                                    </th>
                                    <th
                                        scope="col"
                                        className="py-3 font-normal"
                                    >
                                        Submitted by
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="text-foreground text-base">
                                {record.history.map(reading => (
                                    <tr key={reading.at}>
                                        <td className="py-5">
                                            {shortTime(reading.at)}
                                        </td>
                                        <td className="py-5 tabular-nums">
                                            {reading.score}
                                        </td>
                                        <td className="py-5">
                                            {reading.submittedBy}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </SectionCard>
                </div>

                <SectionCard title="Score components">
                    <table className="w-full text-left">
                        <caption className="sr-only">
                            {latest
                                ? `How the reading at ${shortTime(latest.at)} adds up`
                                : "How the latest reading adds up"}
                        </caption>
                        <thead className="border-border text-muted-foreground border-y text-sm">
                            <tr>
                                <th scope="col" className="py-3 font-normal">
                                    Parameter
                                </th>
                                <th scope="col" className="py-3 font-normal">
                                    Recorded value
                                </th>
                                <th
                                    scope="col"
                                    className="py-3 text-right font-normal"
                                >
                                    Points
                                </th>
                            </tr>
                        </thead>
                        <tbody className="text-foreground text-base">
                            {record.components.map(c => (
                                <tr key={c.parameter}>
                                    <th
                                        scope="row"
                                        className="py-4 pr-3 font-normal"
                                    >
                                        {c.parameter}
                                    </th>
                                    <td className="py-4 pr-3 whitespace-nowrap">
                                        {c.value}
                                    </td>
                                    <td className="py-4 text-right tabular-nums">
                                        {c.points}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <div className="bg-muted flex items-center justify-between rounded-lg px-3 py-3">
                        <span className="text-foreground text-sm">
                            Total NEWS2
                        </span>
                        <span className="text-foreground text-base font-semibold">
                            {`${total} ${total === 1 ? "point" : "points"}`}
                        </span>
                    </div>
                </SectionCard>
            </div>
        </div>
    );
}

/** Oldest to newest, each tint darker than the last. */
const BAR_TINTS = ["bg-primary/20", "bg-primary/45", "bg-primary"];
const MAX_BAR = 64;

function TrendBars({ record }: { record: EwsRecord }) {
    const readings = record.history.slice(0, 3).reverse();
    if (record.trend.length === 0 || readings.length === 0) {
        return (
            <p className="text-muted-foreground py-6 text-center text-sm">
                No readings in the last 24 hours.
            </p>
        );
    }
    const highest = Math.max(...readings.map(r => r.score), 1);

    return (
        <ol className="flex items-end justify-around gap-4 pt-6">
            {readings.map((reading, index) => (
                <li
                    key={reading.at}
                    className="flex flex-col items-center gap-2"
                >
                    <span className="text-foreground text-base font-semibold tabular-nums">
                        {reading.score}
                    </span>
                    <span
                        aria-hidden="true"
                        className={cn(
                            "w-8 rounded-sm",
                            BAR_TINTS[index + 3 - readings.length],
                        )}
                        style={{
                            height: `${Math.max(
                                8,
                                (reading.score / highest) * MAX_BAR,
                            )}px`,
                        }}
                    />
                    <span className="text-subtle-foreground text-sm">
                        {shortTime(reading.at)}
                    </span>
                </li>
            ))}
        </ol>
    );
}
