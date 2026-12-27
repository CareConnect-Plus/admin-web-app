"use client";

import * as React from "react";
import { notFound } from "next/navigation";

import {
    DetailGrid,
    PageHeader,
    SectionCard,
    type BreadcrumbItem,
} from "@/components/patterns/page";
import { Badge } from "@/components/ui/badge";
import { NotYet, StatusBadge } from "@/features/finance/components/FinanceBits";
import { Stars } from "@/features/reports/components/ReportBits";
import { CalendarTickIcon } from "@/features/shell/icons";
import { VISIT_STATUS } from "@/features/visits/components/visitStatus";
import {
    findVisit,
    minutesBetween,
    type Coordinates,
    type EmarState,
    type Visit,
} from "@/features/visits/stubs/visits";
import { formatDate, formatTime } from "@/lib/format";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Visits & Operations", href: "/visits", icon: CalendarTickIcon },
    { label: "Visits", href: "/visits" },
    { label: "Visit detail" },
];

const timeOrDash = (value: string | null, label: string) =>
    value ? formatTime(value) : <NotYet label={label} />;

/** "6.52441° N, 3.37921° E" */
function formatCoordinates({ latitude, longitude }: Coordinates) {
    const part = (value: number, positive: string, negative: string) =>
        `${Math.abs(value).toFixed(5)}° ${value < 0 ? negative : positive}`;
    return `${part(latitude, "N", "S")}, ${part(longitude, "E", "W")}`;
}

const yesNo = (value: boolean) => (value ? "Yes" : "No");

/** One visit's record (spec 0017). Read only. */
export function VisitDetailScreen({ visitRef }: { visitRef: string }) {
    const visit = findVisit(visitRef); // STUB: becomes the visit query
    if (!visit) notFound();

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={`Visit ${visit.ref}`}
                titleAddon={
                    <StatusBadge status={visit.status} styles={VISIT_STATUS} />
                }
                description={`${formatDate(visit.scheduledStart)} • ${visit.service}`}
                breadcrumb={BREADCRUMB}
            />

            <div className="flex flex-col gap-6">
                <section
                    aria-label="Visit summary"
                    className="border-border bg-card rounded-xl border p-6 shadow-sm"
                >
                    <DetailGrid
                        className="lg:grid-cols-4"
                        items={[
                            { label: "Patient", value: visit.patient.name },
                            { label: "Patient ID", value: visit.patient.code },
                            { label: "Carer", value: visit.carer.name },
                            {
                                label: "Visit date",
                                value: formatDate(visit.scheduledStart),
                            },
                        ]}
                    />
                </section>

                <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,689fr)_minmax(0,403fr)]">
                    <div className="flex flex-col gap-6">
                        <TimingCard visit={visit} />
                        <GpsCard visit={visit} />
                        <RatingCard rating={visit.rating} />
                    </div>
                    <div className="flex flex-col gap-6">
                        <SectionCard title="Care delivery information">
                            <DetailGrid
                                columns={1}
                                items={[
                                    {
                                        label: "eMAR completion",
                                        value: <Emar state={visit.emar} />,
                                    },
                                    {
                                        label: "Biometric readings recorded",
                                        value: yesNo(visit.biometricsRecorded),
                                    },
                                    {
                                        label: "Incident flagged",
                                        value: yesNo(visit.incidentFlagged),
                                    },
                                    {
                                        label: "Patient PIN captured",
                                        value: yesNo(visit.patientPinCaptured),
                                    },
                                ]}
                            />
                        </SectionCard>
                        <SectionCard title="Visit note">
                            <DetailGrid
                                columns={1}
                                items={[
                                    {
                                        label: "Visit note",
                                        value: visit.note ?? "No note yet",
                                    },
                                ]}
                            />
                        </SectionCard>
                    </div>
                </div>
            </div>
        </div>
    );
}

function TimingCard({ visit }: { visit: Visit }) {
    const { actualStart, actualEnd, scheduledStart, scheduledEnd } = visit;
    return (
        <SectionCard title="Visit timing">
            <DetailGrid
                columns={2}
                items={[
                    {
                        label: "Scheduled start time",
                        value: formatTime(scheduledStart),
                    },
                    {
                        label: "Actual start time",
                        value: timeOrDash(actualStart, "Not started"),
                    },
                    {
                        label: "Scheduled end time",
                        value: formatTime(scheduledEnd),
                    },
                    {
                        label: "Actual end time",
                        value: timeOrDash(actualEnd, "Not ended"),
                    },
                    {
                        label: "Scheduled duration",
                        value: `${minutesBetween(scheduledStart, scheduledEnd)} mins`,
                    },
                    {
                        label: "Actual duration",
                        value:
                            actualStart && actualEnd ? (
                                `${minutesBetween(actualStart, actualEnd)} mins`
                            ) : (
                                <NotYet label="Not ended" />
                            ),
                    },
                ]}
            />
        </SectionCard>
    );
}

function GpsCard({ visit }: { visit: Visit }) {
    const position = (value: Coordinates | null) =>
        value ? formatCoordinates(value) : <NotYet label="No GPS recorded" />;
    // A canceled visit was never due a check in.
    const awaited = !visit.actualStart && visit.status !== "CANCELED";

    return (
        <SectionCard
            title="Check-in & Check-out GPS"
            actions={awaited && <Badge tone="warning">Not checked-in</Badge>}
        >
            <DetailGrid
                columns={2}
                items={[
                    {
                        label: "Check-in",
                        value: timeOrDash(visit.actualStart, "Not checked in"),
                    },
                    {
                        label: "Check-in latitude, longitude",
                        value: position(visit.checkInGps),
                    },
                    {
                        label: "Check-out",
                        value: timeOrDash(visit.actualEnd, "Not checked out"),
                    },
                    {
                        label: "Check-out latitude, longitude",
                        value: position(visit.checkOutGps),
                    },
                ]}
            />
        </SectionCard>
    );
}

function Emar({ state }: { state: EmarState }) {
    if (state === "NOT_STARTED") return "Not yet";
    return state === "COMPLETED" ? (
        <Badge tone="success">Completed</Badge>
    ) : (
        <Badge tone="warning">Pending</Badge>
    );
}

function RatingCard({ rating }: { rating: Visit["rating"] }) {
    return (
        <SectionCard title="Rating">
            <div className="flex flex-col gap-2">
                <DetailGrid
                    columns={1}
                    items={[
                        {
                            label: "Satisfaction rating",
                            value: rating ? (
                                <span className="flex items-center gap-1 text-base">
                                    {rating.score.toFixed(1)}
                                    <span className="sr-only">out of 5</span>
                                    <Stars value={rating.score} />
                                </span>
                            ) : (
                                "No rating yet"
                            ),
                        },
                    ]}
                />
                {rating?.feedback && (
                    <div className="bg-muted flex flex-col gap-2 rounded-sm p-4">
                        <h3 className="text-muted-foreground text-sm">
                            Patient feedback
                        </h3>
                        <p className="text-foreground text-base text-pretty">
                            {rating.feedback}
                        </p>
                    </div>
                )}
            </div>
        </SectionCard>
    );
}
