"use client";

import { useQuery } from "@tanstack/react-query";
import { notFound } from "next/navigation";

import {
    DetailGrid,
    PageHeader,
    SectionCard,
    type BreadcrumbItem,
} from "@/components/patterns/page";
import { Badge } from "@/components/ui/badge";
import { NotYet } from "@/features/finance/components/FinanceBits";
import { Loaded } from "@/features/patients/components/PatientGate";
import { styleOf } from "@/features/patients/patientLabels";
import { Stars } from "@/features/reports/components/ReportBits";
import { CalendarTickIcon } from "@/features/shell/icons";
import { visitsQueries } from "@/features/visits/api/visitsQueries";
import { VisitStatusBadge } from "@/features/visits/components/VisitStatusBadge";
import type { GpsPoint, VisitDetail } from "@/features/visits/types";
import { EMAR_STATUS, patientName } from "@/features/visits/visitLabels";
import { formatDate, formatTime } from "@/lib/format";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Visits & Operations", href: "/visits", icon: CalendarTickIcon },
    { label: "Visits", href: "/visits" },
    { label: "Visit detail" },
];

const timeOrDash = (value: string | null | undefined, label: string) =>
    value ? formatTime(value) : <NotYet label={label} />;

/** "6.52441° N, 3.37921° E" */
function formatCoordinates(latitude: number, longitude: number) {
    const part = (value: number, positive: string, negative: string) =>
        `${Math.abs(value).toFixed(5)}° ${value < 0 ? negative : positive}`;
    return `${part(latitude, "N", "S")}, ${part(longitude, "E", "W")}`;
}

const yesNo = (value: boolean) => (value ? "Yes" : "No");

/** One visit's record (spec 0017). Read only. */
export function VisitDetailScreen({ visitId }: { visitId: string }) {
    const query = useQuery(visitsQueries.detail(visitId));
    const status = query.error?.status;
    // ASSUMED: an id that is not a UUID answers 400. An unknown one is 404.
    if (!query.data && (status === 404 || status === 400)) notFound();
    return (
        <Loaded query={query} label="this visit">
            {visit => <VisitRecord visit={visit} />}
        </Loaded>
    );
}

function VisitRecord({ visit }: { visit: VisitDetail }) {
    const day = visit.scheduledStart ?? visit.visitDate;
    const date = day && formatDate(day);
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={visit.visitRef ? `Visit ${visit.visitRef}` : "Visit"}
                titleAddon={<VisitStatusBadge status={visit.status} />}
                description={[date, visit.serviceType]
                    .filter(Boolean)
                    .join(" • ")}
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
                            { label: "Patient", value: patientName(visit) },
                            {
                                label: "Patient ID",
                                value: visit.patientCode ?? <NotYet />,
                            },
                            {
                                label: "Carer",
                                value: visit.carer?.name ?? (
                                    <NotYet label="No carer assigned" />
                                ),
                            },
                            {
                                label: "Visit date",
                                value: date ?? <NotYet label="No date" />,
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
                        {visit.status === "CANCELLED" && (
                            <SectionCard title="Cancellation">
                                <DetailGrid
                                    columns={1}
                                    items={[
                                        {
                                            label: "Cancel reason",
                                            value:
                                                visit.cancelReason?.trim() ||
                                                "No reason recorded",
                                        },
                                    ]}
                                />
                            </SectionCard>
                        )}
                        <SectionCard title="Care delivery information">
                            <DetailGrid
                                columns={1}
                                items={[
                                    {
                                        label: "eMAR completion",
                                        value: (
                                            <Emar status={visit.emarStatus} />
                                        ),
                                    },
                                    {
                                        label: "Biometric readings recorded",
                                        value: yesNo(
                                            visit.biometricReadingsRecorded,
                                        ),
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
                                        value: visit.visitNote ?? "No note yet",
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

function TimingCard({ visit }: { visit: VisitDetail }) {
    const { actualStart, actualEnd, actualMinutes } = visit;
    return (
        <SectionCard title="Visit timing">
            <DetailGrid
                columns={2}
                items={[
                    {
                        label: "Scheduled start time",
                        value: timeOrDash(
                            visit.scheduledStart,
                            "Not scheduled",
                        ),
                    },
                    {
                        label: "Actual start time",
                        value: timeOrDash(actualStart, "Not started"),
                    },
                    {
                        label: "Scheduled end time",
                        value: timeOrDash(visit.scheduledEnd, "Not scheduled"),
                    },
                    {
                        label: "Actual end time",
                        value: timeOrDash(actualEnd, "Not ended"),
                    },
                    {
                        label: "Scheduled duration",
                        value: `${visit.scheduledMinutes} mins`,
                    },
                    {
                        label: "Actual duration",
                        value:
                            typeof actualMinutes === "number" ? (
                                `${actualMinutes} mins`
                            ) : (
                                <NotYet label="Not ended" />
                            ),
                    },
                ]}
            />
        </SectionCard>
    );
}

function GpsCard({ visit }: { visit: VisitDetail }) {
    const { checkIn, checkOut } = visit;
    const position = (point: GpsPoint | null) =>
        typeof point?.latitude === "number" &&
        typeof point.longitude === "number" ? (
            formatCoordinates(point.latitude, point.longitude)
        ) : (
            <NotYet label="No GPS recorded" />
        );
    // A canceled visit was never due a check in.
    const awaited = !visit.checkedIn && visit.status !== "CANCELLED";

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
                        value: timeOrDash(checkIn?.at, "Not checked in"),
                    },
                    {
                        label: "Check-in latitude, longitude",
                        value: position(checkIn),
                    },
                    {
                        label: "Check-out",
                        value: timeOrDash(checkOut?.at, "Not checked out"),
                    },
                    {
                        label: "Check-out latitude, longitude",
                        value: position(checkOut),
                    },
                ]}
            />
        </SectionCard>
    );
}

/** A badge only once there is medication to follow, as in the Figma. */
function Emar({ status }: { status: string | null }) {
    if (!status) return <NotYet />;
    const { label, tone } = styleOf(EMAR_STATUS, status);
    return tone === "neutral" ? label : <Badge tone={tone}>{label}</Badge>;
}

function RatingCard({ rating }: { rating: VisitDetail["rating"] }) {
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
