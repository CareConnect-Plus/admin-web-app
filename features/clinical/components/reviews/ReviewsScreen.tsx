"use client";

import * as React from "react";
import { HeartPulseIcon, PlusIcon } from "lucide-react";

import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import {
    CardRow,
    RecordCard,
    wait,
} from "@/features/clinical/components/ClinicalBits";
import { REVIEW_STATUS } from "@/features/clinical/components/clinicalStatus";
import { ScheduleReviewDialog } from "@/features/clinical/components/reviews/ScheduleReviewDialog";
import type { ScheduleReviewInput } from "@/features/clinical/hooks/useScheduleReviewController";
import { nextDueFrom } from "@/features/clinical/lib/reviewDates";
import {
    CLINICAL_PATIENTS,
    findClinicalPatient,
} from "@/features/clinical/stubs/people";
import {
    REVIEWS_STUB,
    REVIEW_CYCLES,
    type ReviewSchedule,
} from "@/features/clinical/stubs/reviews";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { Can } from "@/features/permissions/components/Can";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notify";

const TABS: FinanceTab<ReviewSchedule>[] = [
    { value: "all", label: "All" },
    {
        value: "completed",
        label: "Completed",
        match: r => r.status === "COMPLETED",
    },
    {
        value: "upcoming",
        label: "Upcoming",
        match: r => r.status === "UPCOMING" || r.status === "DUE_SOON",
    },
    { value: "overdue", label: "Overdue", match: r => r.status === "OVERDUE" },
];

const href = (r: ReviewSchedule) =>
    `/clinical/reviews/${encodeURIComponent(r.id)}`;

/**
 * Clinical Review Schedule (spec 0011): review totals and each patient's
 * schedule as a card, plus scheduling a new review. UI only.
 */
export function ReviewsScreen() {
    // STUB: the schedules query, plus any scheduled in this session.
    const [rows, setRows] = React.useState(REVIEWS_STUB);
    const [scheduleOpen, setScheduleOpen] = React.useState(false);
    const count = (...statuses: ReviewSchedule["status"][]) =>
        rows.filter(r => statuses.includes(r.status)).length;
    const unscheduled = CLINICAL_PATIENTS.filter(
        p => !rows.some(r => r.patient.id === p.id),
    );

    const schedule = async (input: ScheduleReviewInput) => {
        const patient = findClinicalPatient(input.patientId);
        if (!patient) return;
        await wait(600); // STUB: becomes the schedule review mutation
        const due = nextDueFrom(new Date(), input.cycle).toISOString();
        setRows(current => [
            {
                id: `rev-new-${patient.id}`,
                patient,
                status: "UPCOMING",
                cycle: input.cycle,
                lastReviewAt: null,
                nextDueAt: due,
                overdueAfterDays: input.overdueDays,
                notes: input.notes,
                completionNote: null,
                completedBy: null,
                completedAt: null,
                events: [],
            },
            ...current,
        ]);
        notify.success(
            "Review scheduled",
            `${patient.name}’s ${REVIEW_CYCLES[input.cycle].label.toLowerCase()} review is due ${formatDate(due)}.`,
        );
    };

    const scheduleButton = (variant: "primary" | "secondary") => (
        <Button
            size={variant === "primary" ? "lg" : "md"}
            variant={variant}
            onClick={() => setScheduleOpen(true)}
        >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Schedule Review
        </Button>
    );

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Clinical Review Schedule"
                description="Configure patient review schedules, track upcoming reviews, and ensure clinical reviews are completed on time."
                actions={
                    <Can permission="CLINICAL_MANAGEMENT.write">
                        {scheduleButton("primary")}
                    </Can>
                }
            />

            <MetricGroup className="lg:grid-cols-4">
                <MetricCard
                    label="Total scheduled"
                    value={rows.length}
                    hint="Active review schedules"
                />
                <MetricCard
                    label="Upcoming reviews"
                    value={count("UPCOMING", "DUE_SOON")}
                    hint="Due within 7 days"
                />
                <MetricCard
                    label="Overdue reviews"
                    value={count("OVERDUE")}
                    hint="Require attention"
                />
                <MetricCard
                    label="Completed reviews"
                    value={count("COMPLETED")}
                    hint="This month"
                />
            </MetricGroup>

            <FinanceTable
                label="Clinical reviews"
                prefix="reviews"
                tabs={TABS}
                rows={rows}
                pageSize={6}
                getRowId={r => r.id}
                getRowHref={href}
                getDate={r => r.nextDueAt}
                dateLabel="Next due date"
                renderCard={r => <ReviewCard review={r} />}
                empty={{
                    icon: HeartPulseIcon,
                    title: "No clinical review scheduled yet",
                    text: "No clinical reviews have been scheduled yet. Schedule a review to start tracking patient review dates and upcoming follow-ups.",
                    action: (
                        <Can permission="CLINICAL_MANAGEMENT.write">
                            {scheduleButton("secondary")}
                        </Can>
                    ),
                }}
            />

            <ScheduleReviewDialog
                open={scheduleOpen}
                onOpenChange={setScheduleOpen}
                patients={unscheduled.length ? unscheduled : CLINICAL_PATIENTS}
                onSave={schedule}
            />
        </div>
    );
}

/** One patient's schedule card; the whole card opens the review. */
function ReviewCard({ review: r }: { review: ReviewSchedule }) {
    return (
        <RecordCard href={href(r)} label={`${r.patient.name}, review`}>
            <span>
                <StatusBadge status={r.status} styles={REVIEW_STATUS} />
            </span>
            <span className="flex flex-col gap-2">
                <span className="text-foreground text-lg font-bold">
                    {r.patient.name}
                </span>
                <span className="text-subtle-foreground text-sm">
                    {r.patient.code}
                </span>
            </span>
            <CardRow label="Review cycle">
                {REVIEW_CYCLES[r.cycle].card}
            </CardRow>
            <span className="flex items-end justify-between gap-4 text-sm">
                <span className="flex flex-col gap-1.5">
                    <span className="text-subtle-foreground">Last review</span>
                    <span className="text-foreground font-medium">
                        {r.lastReviewAt
                            ? formatDate(r.lastReviewAt)
                            : "None yet"}
                    </span>
                </span>
                <span className="flex flex-col items-end gap-1.5">
                    <span className="text-subtle-foreground">
                        Next due date
                    </span>
                    <span className="text-foreground font-medium">
                        {formatDate(r.nextDueAt)}
                    </span>
                </span>
            </span>
        </RecordCard>
    );
}
