"use client";

import Link from "next/link";
import {
    CheckIcon,
    MapPinIcon,
    PhoneIcon,
    TriangleAlertIcon,
    XIcon,
} from "lucide-react";

import { EmptyState } from "@/components/patterns/states";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { plural } from "@/features/clinical/components/ClinicalBits";
import { NotYet } from "@/features/finance/components/FinanceBits";
import { formatPhone } from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import type { MapPin } from "@/features/visits/types";
import {
    carerName,
    isCheckedOut,
    isLocated,
    needsAttention,
    patientName,
} from "@/features/visits/visitLabels";
import { formatElapsed, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export const VISIT_DETAILS_TITLE_ID = "visit-details-title";

/** The card beside the live map: the chosen visit, or how to choose one. */
export function VisitDetailsPanel({
    visit,
    visitCount,
    onClose,
}: {
    visit: MapPin | null;
    /** How many visits the map shows. */
    visitCount: number;
    onClose: () => void;
}) {
    return (
        <section
            aria-labelledby={VISIT_DETAILS_TITLE_ID}
            className="border-border bg-card flex min-h-[512px] flex-col gap-6 rounded-md border p-5 xl:w-[340px] xl:shrink-0"
        >
            <div className="flex items-center justify-between">
                <h2
                    id={VISIT_DETAILS_TITLE_ID}
                    // Takes the focus when a notice opens a visit.
                    tabIndex={-1}
                    className="text-foreground text-base font-semibold outline-none"
                >
                    Visit details
                </h2>
                {visit && (
                    <button
                        type="button"
                        aria-label="Close visit details"
                        onClick={onClose}
                        className="text-foreground hover:bg-muted focus-ring -m-2 flex cursor-pointer rounded-sm p-2 transition-colors"
                    >
                        <XIcon aria-hidden="true" className="size-4.5" />
                    </button>
                )}
            </div>
            <p role="status" className="sr-only">
                {visit &&
                    `Showing the visit to ${patientName(visit)} by ${carerName(visit)}`}
            </p>
            {visit ? (
                <VisitInformation visit={visit} />
            ) : visitCount > 0 ? (
                <EmptyState
                    icon={MapPinIcon}
                    title="Select a visit pin"
                    text={
                        <>
                            Choose a pin on the map to view the carer, patient,
                            visit timing and liveness status.
                            <span className="mt-3 block text-xs">
                                {`${plural(visitCount, "visit", "visits")} on the map`}
                            </span>
                        </>
                    }
                    className="flex-1 px-0"
                />
            ) : (
                <EmptyState
                    icon={MapPinIcon}
                    title="No visits to show"
                    text="When a visit appears on the map, select its pin to see the details."
                    className="flex-1 px-0"
                />
            )}
        </section>
    );
}

function VisitInformation({ visit }: { visit: MapPin }) {
    const { address, carerPhone, elapsedSeconds, startedAt } = visit;
    return (
        <>
            <div className="flex flex-col gap-3.5">
                <div className="flex items-center justify-between">
                    <Link
                        href={`/visits/${encodeURIComponent(visit.visitId)}`}
                        className="text-muted-foreground hover:text-foreground focus-ring rounded-sm text-sm hover:underline"
                    >
                        {visit.visitRef ?? "Visit record"}
                    </Link>
                    {isCheckedOut(visit) ? (
                        <Badge tone="neutral">Checked out</Badge>
                    ) : (
                        <Badge tone="info">In progress</Badge>
                    )}
                </div>
                <dl className="flex flex-col gap-2.5 text-sm">
                    <Row label="Carer" value={carerName(visit)} />
                    <Row label="Patient" value={patientName(visit)} />
                </dl>
                {address && (
                    <p className="text-muted-foreground flex items-center gap-2 text-sm">
                        <MapPinIcon
                            aria-hidden="true"
                            className="size-5 shrink-0"
                        />
                        {address}
                    </p>
                )}
                <dl className="bg-muted grid grid-cols-2 gap-5 rounded-sm p-3">
                    <Timing
                        label="Started"
                        value={
                            startedAt ? (
                                formatTime(startedAt)
                            ) : (
                                <NotYet label="Not recorded" />
                            )
                        }
                    />
                    <Timing
                        label="Elapsed"
                        value={
                            typeof elapsedSeconds === "number" ? (
                                formatElapsed(elapsedSeconds)
                            ) : (
                                <NotYet label="Not recorded" />
                            )
                        }
                    />
                </dl>
                <Liveness visit={visit} />
                <Location visit={visit} />
            </div>
            <Can permission="VISITS_OPERATIONS.write">
                {carerPhone ? (
                    <div className="flex flex-col gap-2">
                        <a
                            href={`tel:${carerPhone.replace(/[^+\d]/g, "")}`}
                            className={cn(
                                buttonVariants({ size: "lg" }),
                                "w-full text-base",
                            )}
                        >
                            <PhoneIcon aria-hidden="true" className="size-5" />
                            Contact Carer
                        </a>
                        <p className="text-muted-foreground text-center text-sm tabular-nums">
                            {formatPhone(carerPhone)}
                        </p>
                    </div>
                ) : (
                    <p className="text-muted-foreground text-sm">
                        No phone number is recorded for this carer.
                    </p>
                )}
            </Can>
        </>
    );
}

function Row({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-foreground font-medium">{value}</dd>
        </div>
    );
}

function Timing({ label, value }: { label: string; value: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground text-sm">{label}</dt>
            <dd className="text-foreground text-base font-medium tabular-nums">
                {value}
            </dd>
        </div>
    );
}

/** Where the pin comes from. It marks a check in or out, never a live GPS. */
function Location({ visit }: { visit: MapPin }) {
    const warning = !isLocated(visit)
        ? "Location unavailable · Not on the map"
        : visit.locationSource === "PATIENT_ADDRESS"
          ? "GPS unavailable · Showing patient address"
          : null;
    if (warning)
        return (
            <p className="text-warning flex items-center gap-1.5 text-sm">
                <TriangleAlertIcon
                    aria-hidden="true"
                    className="size-4 shrink-0"
                />
                {warning}
            </p>
        );
    const event =
        visit.locationSource === "CHECK_OUT" ? "check out" : "check in";
    return (
        <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
            <CheckIcon
                aria-hidden="true"
                className="text-success size-4 shrink-0"
            />
            {`GPS from ${event}`}
            {visit.locationAt && ` · ${formatTime(visit.locationAt)}`}
        </p>
    );
}

function Liveness({ visit }: { visit: MapPin }) {
    const time = visit.livenessAt && formatTime(visit.livenessAt);
    if (needsAttention(visit))
        return (
            <div className="bg-danger-tint text-danger flex flex-col gap-1 rounded-sm p-3">
                <p className="flex items-center gap-1.5 text-sm font-medium">
                    <TriangleAlertIcon aria-hidden="true" className="size-5" />
                    Liveness check needs attention
                </p>
                <p className="text-xs text-pretty">
                    {`${time ? `Latest check was not verified at ${time}.` : "The carer has not passed a check since checking in."} Contact the carer to check in.`}
                </p>
            </div>
        );
    if (visit.livenessStatus === "VERIFIED")
        return (
            <div className="bg-muted flex flex-col gap-1 rounded-sm p-3">
                <p className="text-success flex items-center gap-1.5 text-sm font-medium">
                    <CheckIcon aria-hidden="true" className="size-5" />
                    Liveness check verified
                </p>
                {time && (
                    <p className="text-muted-foreground text-xs">
                        {`Latest check verified at ${time}.`}
                    </p>
                )}
            </div>
        );
    return (
        <div className="bg-muted text-muted-foreground rounded-sm p-3 text-sm font-medium">
            {visit.livenessStatus === "PENDING"
                ? "Liveness check pending"
                : visit.livenessStatus === "NEEDS_ATTENTION"
                  ? "Checked out without a verified liveness check"
                  : "No liveness check recorded"}
        </div>
    );
}
