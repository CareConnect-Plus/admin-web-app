"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { HeartPulseIcon, PlusIcon } from "lucide-react";

import { SelectField } from "@/components/form/select-field";
import {
    FiltersPopover,
    tableFilter,
    useTableParams,
    useTableSearch,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import { clinicalQueries } from "@/features/clinical/api/clinicalQueries";
import {
    CardRow,
    NOT_RECORDED,
    RecordCard,
    StateBadge,
    patientTitle,
} from "@/features/clinical/components/ClinicalBits";
import {
    ClinicalFigures,
    ClinicalList,
    ListBoundary,
    listParams,
    tabValues,
    type ClinicalTab,
} from "@/features/clinical/components/ClinicalList";
import {
    REVIEW_CYCLE,
    REVIEW_STATUS,
} from "@/features/clinical/components/clinicalStatus";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { ScheduleReviewDialog } from "@/features/clinical/components/reviews/ScheduleReviewDialog";
import {
    REVIEW_CYCLES,
    type Review,
    type ReviewStatus,
} from "@/features/clinical/types";
import { optionsOf, wordOf } from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import { formatDate } from "@/lib/format";

const TABS: readonly ClinicalTab<ReviewStatus>[] = [
    { value: "all", label: "All" },
    { value: "completed", label: "Completed", status: "COMPLETED" },
    // The API counts "due soon" as upcoming too.
    { value: "upcoming", label: "Upcoming", status: "UPCOMING" },
    { value: "overdue", label: "Overdue", status: "OVERDUE" },
];

const FILTERS = { cycle: tableFilter.oneOf(REVIEW_CYCLES) };

/**
 * Clinical Review Schedule (spec 0011): the figures and each patient's review
 * as a card, plus scheduling a new one.
 */
export function ReviewsScreen() {
    const [scheduling, setScheduling] = React.useState(false);
    const schedule = () => setScheduling(true);
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Clinical Review Schedule"
                description="Configure patient review schedules, track upcoming reviews, and ensure clinical reviews are completed on time."
                actions={
                    <Can permission="CLINICAL_MANAGEMENT.write">
                        <Button size="lg" onClick={schedule}>
                            <PlusIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                            />
                            Schedule Review
                        </Button>
                    </Can>
                }
            />
            <ListBoundary label="clinical reviews">
                <Reviews onSchedule={schedule} />
            </ListBoundary>
            <ScheduleReviewDialog
                open={scheduling}
                onOpenChange={setScheduling}
            />
        </div>
    );
}

function Reviews({ onSchedule }: { onSchedule: () => void }) {
    const params = useTableParams({
        prefix: "reviews",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: FILTERS,
    });
    const search = useTableSearch(params);
    const { cycle } = params.filters;
    const summary = useQuery(clinicalQueries.reviewSummary());
    const list = useQuery(
        clinicalQueries.reviews({
            ...listParams(TABS, params, search.search),
            ...(cycle ? { cycle } : {}),
        }),
    );

    return (
        <>
            <RefreshNotice queries={[summary, list]} />
            <ClinicalFigures
                label="review figures"
                query={summary}
                figures={[
                    {
                        label: "Total scheduled",
                        value: s => s.totalScheduled,
                        hint: "Active review schedules",
                    },
                    {
                        label: "Upcoming reviews",
                        value: s => s.upcoming,
                        hint: "Due within 7 days",
                    },
                    {
                        label: "Overdue reviews",
                        value: s => s.overdue,
                        hint: "Require attention",
                    },
                    {
                        label: "Completed reviews",
                        value: s => s.completedThisMonth,
                        hint: "This month",
                    },
                ]}
            />
            <ClinicalList
                label="Clinical reviews"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search reviews"
                tabs={TABS}
                filters={
                    <FiltersPopover
                        values={params.filters}
                        defaults={params.defaultFilters}
                        activeCount={params.activeFilterCount}
                        onApply={params.setFilters}
                        title="Filter clinical reviews"
                    >
                        {formik => (
                            <SelectField
                                label="Review cycle"
                                placeholder="Any cycle"
                                options={optionsOf(REVIEW_CYCLE)}
                                field={formik.getFieldProps("cycle")}
                                meta={formik.getFieldMeta("cycle")}
                                helpers={formik.getFieldHelpers("cycle")}
                            />
                        )}
                    </FiltersPopover>
                }
                getRowId={review => review.id}
                renderCard={review => <ReviewCard review={review} />}
                empty={{
                    icon: HeartPulseIcon,
                    title: "No clinical review scheduled yet",
                    text: "No clinical reviews have been scheduled yet. Schedule a review to start tracking patient review dates and upcoming follow-ups.",
                    action: (
                        <Can permission="CLINICAL_MANAGEMENT.write">
                            <Button variant="secondary" onClick={onSchedule}>
                                <PlusIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                />
                                Schedule Review
                            </Button>
                        </Can>
                    ),
                }}
            />
        </>
    );
}

/** One review's card; the whole card opens it. */
function ReviewCard({ review }: { review: Review }) {
    const cycle = wordOf(REVIEW_CYCLE, review.cycle) || NOT_RECORDED;
    return (
        <RecordCard
            href={`/clinical/reviews/${encodeURIComponent(review.id)}`}
            label={`${patientTitle(review)}, ${cycle} review`}
        >
            <span>
                <StateBadge styles={REVIEW_STATUS} value={review.status} />
            </span>
            <span className="flex flex-col gap-2">
                <span className="text-foreground text-lg font-bold">
                    {patientTitle(review)}
                </span>
                {review.patientName && review.patientCode && (
                    <span className="text-subtle-foreground text-sm">
                        {review.patientCode}
                    </span>
                )}
            </span>
            <CardRow label="Review cycle">{cycle}</CardRow>
            <span className="flex items-end justify-between gap-4 text-sm">
                <span className="flex flex-col gap-1.5">
                    <span className="text-subtle-foreground">Last review</span>
                    <span className="text-foreground font-medium">
                        {review.lastReviewOn
                            ? formatDate(review.lastReviewOn)
                            : "None yet"}
                    </span>
                </span>
                <span className="flex flex-col items-end gap-1.5">
                    <span className="text-subtle-foreground">
                        {review.status === "COMPLETED"
                            ? "Was due"
                            : "Next due date"}
                    </span>
                    <span className="text-foreground font-medium">
                        {review.dueOn ? formatDate(review.dueOn) : NOT_RECORDED}
                    </span>
                </span>
            </span>
        </RecordCard>
    );
}
