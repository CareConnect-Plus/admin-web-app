"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { Pagination } from "@/components/patterns/data-table/pagination";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { reportsQueries } from "@/features/reports/api/reportsQueries";
import { Stars } from "@/features/reports/components/ReportBits";
import { ReportPart } from "@/features/reports/components/ReportPart";
import type { DateWindow } from "@/features/reports/lib/period";
import type { RatedVisit } from "@/features/reports/types";
import { formatDate, formatDateTime } from "@/lib/format";

const PAGE_SIZE = 5;

/** One low rated visit: when, for whom, the stars and what the patient said. */
function VisitItem({ visit }: { visit: RatedVisit }) {
    const name = visit.visitRef ?? "Visit";
    return (
        <li className="border-border flex flex-col gap-1.5 border-t py-4 first:border-t-0 first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                {visit.visitId ? (
                    <Link
                        href={`/visits/${encodeURIComponent(visit.visitId)}`}
                        className="text-primary focus-ring rounded-sm font-semibold hover:underline"
                    >
                        {name}
                    </Link>
                ) : (
                    <span className="text-foreground font-semibold">
                        {name}
                    </span>
                )}
                <span className="flex items-center gap-2">
                    <span className="tabular-nums">
                        {visit.rating}
                        <span className="sr-only"> out of 5 stars</span>
                    </span>
                    <Stars value={visit.rating} />
                </span>
            </div>
            <p className="text-muted-foreground">
                {[
                    visit.patientName ?? "Patient not recorded",
                    visit.scheduledStart
                        ? formatDateTime(visit.scheduledStart)
                        : "Date not recorded",
                ].join(" • ")}
            </p>
            <p className="text-foreground wrap-break-word">
                {visit.feedback || "No feedback left"}
            </p>
        </li>
    );
}

function VisitList({
    carerId,
    window,
}: {
    carerId: string;
    window: DateWindow;
}) {
    const [page, setPage] = React.useState(1);
    const query = useQuery(
        reportsQueries.ratedVisits({
            ...window,
            carerId,
            lowOnly: true,
            page: page - 1,
            size: PAGE_SIZE,
        }),
    );
    return (
        <>
            <RefreshNotice queries={[query]} />
            <ReportPart query={query} label="the low rated visits">
                {({ items, totalPages }) => (
                    <>
                        {items.length === 0 ? (
                            <p className="text-muted-foreground">
                                No low rated visits to show.
                            </p>
                        ) : (
                            <ul
                                aria-label="Low rated visits"
                                className="flex flex-col"
                            >
                                {items.map((visit, index) => (
                                    <VisitItem
                                        key={visit.visitId ?? index}
                                        visit={visit}
                                    />
                                ))}
                            </ul>
                        )}
                        <Pagination
                            page={page}
                            totalPages={totalPages}
                            onPageChange={setPage}
                            label="Low rated visits pages"
                        />
                    </>
                )}
            </ReportPart>
        </>
    );
}

/**
 * "View visits" on a carer's row: lists that carer's low rated visits in the
 * period, each opening its visit (spec 0014).
 */
export function LowRatedVisits({
    carerId,
    carerName,
    window,
}: {
    carerId: string;
    carerName: string;
    window: DateWindow;
}) {
    return (
        <Dialog>
            <DialogTrigger className="text-primary focus-ring rounded-sm font-semibold whitespace-nowrap hover:underline">
                View visits
                <span className="sr-only"> rated low for {carerName}</span>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[480px]">
                <DialogHeader>
                    <DialogTitle>Low rated visits</DialogTitle>
                    <DialogDescription>
                        {`${carerName}, ${formatDate(window.from)} to ${formatDate(window.to)}`}
                    </DialogDescription>
                </DialogHeader>
                <VisitList carerId={carerId} window={window} />
            </DialogContent>
        </Dialog>
    );
}
