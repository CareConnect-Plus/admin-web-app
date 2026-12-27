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
import { Button } from "@/components/ui/button";
import {
    comingSoon,
    plural,
} from "@/features/clinical/components/ClinicalBits";
import { Can } from "@/features/permissions/components/Can";
import type { LiveVisit } from "@/features/visits/stubs/visits";
import { formatClock, formatElapsed, formatTime } from "@/lib/format";

/** The card beside the live map: the chosen visit, or how to choose one. */
export function VisitDetailsPanel({
    visit,
    visitCount,
    updatedAt,
    onClose,
}: {
    visit: LiveVisit | null;
    /** How many visits the map shows. */
    visitCount: number;
    updatedAt: number;
    onClose: () => void;
}) {
    return (
        <section
            aria-labelledby="visit-details-title"
            className="border-border bg-card flex min-h-[512px] flex-col gap-6 rounded-md border p-5 xl:w-[340px] xl:shrink-0"
        >
            <div className="flex items-center justify-between">
                <h2
                    id="visit-details-title"
                    className="text-foreground text-base font-semibold"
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
                    `Showing ${visit.carer.name}'s visit to ${visit.patient.name}`}
            </p>
            {visit ? (
                <VisitInformation visit={visit} updatedAt={updatedAt} />
            ) : visitCount > 0 ? (
                <EmptyState
                    icon={MapPinIcon}
                    title="Select a visit pin"
                    text={
                        <>
                            Choose a pin on the map to view the carer, patient,
                            visit timing and liveness status.
                            <span className="mt-3 block text-xs">
                                {`${plural(visitCount, "active visit", "active visits")} on the map`}
                            </span>
                        </>
                    }
                    className="flex-1 px-0"
                />
            ) : (
                <EmptyState
                    icon={MapPinIcon}
                    title="No active visits"
                    text="When a visit appears on the map, select its pin to see the details."
                    className="flex-1 px-0"
                />
            )}
        </section>
    );
}

function VisitInformation({
    visit,
    updatedAt,
}: {
    visit: LiveVisit;
    updatedAt: number;
}) {
    const { live, actualStart, actualEnd } = visit;
    const until = actualEnd ? Date.parse(actualEnd) : updatedAt;
    const elapsed = (until - Date.parse(actualStart)) / 1000;

    return (
        <>
            <div className="flex flex-col gap-3.5">
                <div className="flex items-center justify-between">
                    <Link
                        href={`/visits/${encodeURIComponent(visit.ref)}`}
                        className="text-muted-foreground hover:text-foreground focus-ring rounded-sm text-sm hover:underline"
                    >
                        {visit.ref}
                    </Link>
                    {actualEnd ? (
                        <Badge tone="neutral">Checked out</Badge>
                    ) : (
                        <Badge tone="info">In progress</Badge>
                    )}
                </div>
                <dl className="flex flex-col gap-2.5 text-sm">
                    <Row label="Carer" value={visit.carer.name} />
                    <Row label="Patient" value={visit.patient.name} />
                </dl>
                <p className="text-muted-foreground flex items-center gap-2 text-sm">
                    <MapPinIcon
                        aria-hidden="true"
                        className="size-5 shrink-0"
                    />
                    {live.address}
                </p>
                <dl className="bg-muted grid grid-cols-2 gap-5 rounded-sm p-3">
                    <Timing label="Started" value={formatTime(actualStart)} />
                    <Timing label="Elapsed" value={formatElapsed(elapsed)} />
                </dl>
                <Liveness liveness={live.liveness} />
                {live.gps === "LIVE" ? (
                    <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                        <CheckIcon
                            aria-hidden="true"
                            className="text-success size-4 shrink-0"
                        />
                        {`Live GPS · Updated ${formatClock(updatedAt)}`}
                    </p>
                ) : (
                    <p className="text-warning flex items-center gap-1.5 text-sm">
                        <TriangleAlertIcon
                            aria-hidden="true"
                            className="size-4 shrink-0"
                        />
                        GPS unavailable · Showing patient address
                    </p>
                )}
            </div>
            <Can permission="VISITS_OPERATIONS.write">
                <Button
                    size="lg"
                    className="w-full text-base"
                    // STUB: no frame designs how a carer is contacted yet.
                    onClick={() => comingSoon("Contacting a carer")}
                >
                    <PhoneIcon
                        data-icon="inline-start"
                        aria-hidden="true"
                        className="size-5"
                    />
                    Contact Carer
                </Button>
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

function Timing({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground text-sm">{label}</dt>
            <dd className="text-foreground text-base font-medium tabular-nums">
                {value}
            </dd>
        </div>
    );
}

function Liveness({ liveness }: { liveness: LiveVisit["live"]["liveness"] }) {
    const time = formatTime(liveness.checkedAt);
    if (liveness.verified) {
        return (
            <div className="bg-muted flex flex-col gap-1 rounded-sm p-3">
                <p className="text-success flex items-center gap-1.5 text-sm font-medium">
                    <CheckIcon aria-hidden="true" className="size-5" />
                    Liveness check verified
                </p>
                <p className="text-muted-foreground text-xs">
                    {`Latest check verified at ${time}.`}
                </p>
            </div>
        );
    }
    return (
        <div className="bg-danger-tint text-danger flex flex-col gap-1 rounded-sm p-3">
            <p className="flex items-center gap-1.5 text-sm font-medium">
                <TriangleAlertIcon aria-hidden="true" className="size-5" />
                Liveness check needs attention
            </p>
            <p className="text-xs text-pretty">
                {`Latest check was not verified at ${time}. Contact the carer to check in.`}
            </p>
        </div>
    );
}
