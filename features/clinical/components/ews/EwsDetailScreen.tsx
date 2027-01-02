"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { Pagination } from "@/components/patterns/data-table";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { clinicalQueries } from "@/features/clinical/api/clinicalQueries";
import {
    NOT_RECORDED,
    PatientLink,
    StateBadge,
    clinicalBreadcrumb,
    patientTitle,
    plural,
    when,
} from "@/features/clinical/components/ClinicalBits";
import {
    EWS_PARAMETER,
    EWS_STATUS,
} from "@/features/clinical/components/clinicalStatus";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import {
    NEWS2_PARAMETERS,
    SINGLE_BREACH_POINTS,
} from "@/features/clinical/rules";
import type { EwsDetail, EwsReading } from "@/features/clinical/types";
import { wordOf } from "@/features/patients/patientLabels";
import { formatDate, formatTime, humanizeEnum } from "@/lib/format";
import { cn } from "@/lib/utils";

const BREADCRUMB = clinicalBreadcrumb(
    { label: "EWS/NEWS2", href: "/clinical/ews" },
    "EWS/NEWS2 detail",
);

const HISTORY_ROWS = 10;
const NO_READINGS = "No readings in the last 90 days";

/** "8 Dec 2026 · 10:20", a reading time in the trend and history. */
const shortTime = (at: string | null) =>
    at ? `${formatDate(at)} · ${formatTime(at)}` : NOT_RECORDED;

/**
 * One patient's NEWS2 (spec 0011): the latest score, its trend, the score
 * history and the parts of the latest score. Read only.
 */
export function EwsDetailScreen({ patientId }: { patientId: string }) {
    const query = useQuery(clinicalQueries.score(patientId));
    return (
        <RecordPage query={query} label="this patient's scores">
            {detail => <ScoreRecord detail={detail} patientId={patientId} />}
        </RecordPage>
    );
}

function ScoreRecord({
    detail: { patient, latest, history },
    patientId,
}: {
    detail: EwsDetail;
    patientId: string;
}) {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={patientTitle(patient)}
                titleAddon={
                    <StateBadge styles={EWS_STATUS} value={patient.status} />
                }
                description={
                    patient.patientName && patient.patientCode
                        ? patient.patientCode
                        : undefined
                }
                breadcrumb={BREADCRUMB}
                actions={
                    <PatientLink patientId={patientId}>
                        Open patient record
                    </PatientLink>
                }
            />

            {latest && <LatestNotices latest={latest} />}

            <section
                aria-label="Latest reading"
                className="border-border bg-card rounded-xl border px-4 py-4 shadow-sm"
            >
                <DetailGrid
                    columns={3}
                    items={[
                        {
                            label: "Latest NEWS2",
                            value: latest ? String(latest.score) : NO_READINGS,
                        },
                        {
                            label: "Latest reading",
                            value: latest ? when(latest.readAt) : NO_READINGS,
                        },
                        {
                            label: "Visit reference",
                            value: latest?.visitRef || NOT_RECORDED,
                        },
                    ]}
                />
            </section>

            {/* One column may shrink, so the history table scrolls in its card. */}
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard
                        title="Score trend"
                        description="Last 3 readings · oldest to newest"
                    >
                        <TrendBars history={history} />
                    </SectionCard>
                    <ScoreHistory history={history} />
                </div>
                <ScoreParts latest={latest} />
            </div>
        </div>
    );
}

/** Why the latest score may mislead: too few readings, or a low total that is still a breach. */
function LatestNotices({ latest }: { latest: EwsReading }) {
    const thresholds = useQuery(clinicalQueries.thresholds()).data;
    const partial = latest.parametersScored < NEWS2_PARAMETERS;
    const singleBreach =
        thresholds !== undefined &&
        latest.breach &&
        latest.score < thresholds.breachScore &&
        latest.components.some(part => part.points === SINGLE_BREACH_POINTS);
    return (
        <>
            {partial && (
                <Alert
                    tone="warning"
                    title={`Scored from ${latest.parametersScored} of ${NEWS2_PARAMETERS} readings, so it may be too low`}
                />
            )}
            {singleBreach && (
                <Alert
                    tone="danger"
                    title="One reading scored 3 points, which counts as a breach."
                />
            )}
        </>
    );
}

const HEAD = "py-3 pr-3 font-normal";

/** The API sends every reading at once, so paging happens here. */
function ScoreHistory({ history }: { history: readonly EwsReading[] }) {
    const [wanted, setPage] = React.useState(1);
    const totalPages = Math.max(1, Math.ceil(history.length / HISTORY_ROWS));
    const page = Math.min(wanted, totalPages);
    const start = (page - 1) * HISTORY_ROWS;
    return (
        <SectionCard title="Score history">
            {history.length === 0 ? (
                <p className="text-muted-foreground text-sm">{NO_READINGS}.</p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <caption className="sr-only">
                            NEWS2 scores, newest first
                        </caption>
                        <thead className="border-border text-muted-foreground border-y text-sm">
                            <tr>
                                <th scope="col" className={HEAD}>
                                    Date
                                </th>
                                <th scope="col" className={HEAD}>
                                    NEWS2
                                </th>
                                <th scope="col" className={HEAD}>
                                    Readings scored
                                </th>
                                <th scope="col" className={HEAD}>
                                    Submitted by
                                </th>
                            </tr>
                        </thead>
                        <tbody className="text-foreground text-base">
                            {history
                                .slice(start, start + HISTORY_ROWS)
                                .map((reading, index) => (
                                    <tr
                                        key={`${reading.readAt}-${start + index}`}
                                    >
                                        <td className="py-4 pr-3 whitespace-nowrap">
                                            {shortTime(reading.readAt)}
                                        </td>
                                        <td className="py-4 pr-3 tabular-nums">
                                            {reading.score}
                                        </td>
                                        <td
                                            className={cn(
                                                "py-4 pr-3 tabular-nums",
                                                reading.parametersScored <
                                                    NEWS2_PARAMETERS &&
                                                    "text-warning font-medium",
                                            )}
                                        >
                                            {`${reading.parametersScored} of ${NEWS2_PARAMETERS}`}
                                        </td>
                                        <td className="py-4 pr-3">
                                            {reading.submittedBy ||
                                                NOT_RECORDED}
                                        </td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            )}
            <Pagination
                page={page}
                totalPages={totalPages}
                onPageChange={setPage}
                label="Score history pages"
            />
        </SectionCard>
    );
}

function ScoreParts({ latest }: { latest: EwsReading | null }) {
    if (!latest)
        return (
            <SectionCard title="Score components">
                <p className="text-muted-foreground text-sm">{NO_READINGS}.</p>
            </SectionCard>
        );
    return (
        <SectionCard title="Score components">
            <table className="w-full text-left">
                <caption className="sr-only">
                    {`The parts of the reading at ${shortTime(latest.readAt)}`}
                </caption>
                <thead className="border-border text-muted-foreground border-y text-sm">
                    <tr>
                        <th scope="col" className={HEAD}>
                            Parameter
                        </th>
                        <th scope="col" className={HEAD}>
                            Recorded value
                        </th>
                        <th scope="col" className="py-3 text-right font-normal">
                            Points
                        </th>
                    </tr>
                </thead>
                <tbody className="text-foreground text-base">
                    {latest.components.map((part, index) => (
                        <tr key={part.parameter ?? index}>
                            <th scope="row" className="py-4 pr-3 font-normal">
                                {partName(part.parameter)}
                            </th>
                            <td className="py-4 pr-3">
                                {part.value || NOT_RECORDED}
                            </td>
                            <td className="py-4 text-right tabular-nums">
                                {part.points ?? "Not scored"}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <div className="bg-muted flex items-center justify-between rounded-lg px-3 py-3">
                <span className="text-foreground text-sm">Total NEWS2</span>
                <span className="text-foreground text-base font-semibold">
                    {plural(latest.score, "point", "points")}
                </span>
            </div>
        </SectionCard>
    );
}

function partName(parameter: string | null) {
    if (!parameter) return NOT_RECORDED;
    return parameter in EWS_PARAMETER
        ? wordOf(EWS_PARAMETER, parameter)
        : humanizeEnum(parameter);
}

/** Oldest to newest, each tint darker than the last. */
const BAR_TINTS = ["bg-primary/20", "bg-primary/45", "bg-primary"];
const MAX_BAR = 64;

function TrendBars({ history }: { history: readonly EwsReading[] }) {
    const readings = history.slice(0, 3).reverse();
    if (readings.length === 0) {
        return (
            <p className="text-muted-foreground py-6 text-center text-sm">
                {NO_READINGS}.
            </p>
        );
    }
    const highest = Math.max(...readings.map(({ score }) => score), 1);

    return (
        <ol className="flex items-end justify-around gap-4 pt-6">
            {readings.map((reading, index) => (
                <li
                    key={`${reading.readAt}-${index}`}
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
                    <span className="text-subtle-foreground text-center text-sm">
                        {shortTime(reading.readAt)}
                    </span>
                </li>
            ))}
        </ol>
    );
}
