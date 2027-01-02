"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SaveIcon } from "lucide-react";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { ClashDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { clinicalApi } from "@/features/clinical/api/clinicalApi";
import {
    askAgain,
    clinicalMutations,
    clinicalQueries,
    showRecord,
} from "@/features/clinical/api/clinicalQueries";
import {
    HistoryCard,
    LabelledBlock,
    NOT_RECORDED,
    NoteBlock,
    StateBadge,
    clinicalBreadcrumb,
    patientLabel,
    patientTitle,
    plural,
    when,
} from "@/features/clinical/components/ClinicalBits";
import {
    REVIEW_CYCLE,
    REVIEW_STATUS,
} from "@/features/clinical/components/clinicalStatus";
import { NoteForm } from "@/features/clinical/components/NoteForm";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import {
    todayInLagos,
    useReviewSettingsController,
    type ReviewSettings,
} from "@/features/clinical/hooks/useReviewControllers";
import { nextDueFrom } from "@/features/clinical/lib/reviewDates";
import {
    checkClash,
    decide,
    decidedBy,
    sendOnce,
} from "@/features/clinical/lib/saving";
import {
    DECISION_NOTE_MIN,
    SCHEDULE_NOTES_MAX,
} from "@/features/clinical/rules";
import type { Review, ReviewDetail } from "@/features/clinical/types";
import { NO_CHANGES } from "@/features/patients/components/FormDialog";
import { wordOf } from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import { useCan } from "@/features/permissions/hooks/useCan";
import { useClash } from "@/hooks/useClash";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = clinicalBreadcrumb(
    { label: "Clinical reviews", href: "/clinical/reviews" },
    "Clinical review detail",
);

const day = (value: string | null) =>
    value ? formatDate(value) : NOT_RECORDED;

/**
 * One scheduled review (spec 0011): when it is due, the note that completes
 * it, its settings and history.
 */
export function ReviewDetailScreen({ id }: { id: string }) {
    const query = useQuery(clinicalQueries.review(id));
    return (
        <RecordPage query={query} label="this review">
            {detail => <ReviewRecord detail={detail} />}
        </RecordPage>
    );
}

function ReviewRecord({ detail }: { detail: ReviewDetail }) {
    const { review, history } = detail;
    const mayWrite = useCan("CLINICAL_MANAGEMENT.write");
    const completed = review.status === "COMPLETED";

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={patientTitle(review)}
                titleAddon={
                    <StateBadge styles={REVIEW_STATUS} value={review.status} />
                }
                description="Clinical review details"
                breadcrumb={BREADCRUMB}
            />

            {review.status === "OVERDUE" && (
                <Alert tone="danger" title="Review overdue">
                    {`This review was due ${day(review.dueOn)}. It stays overdue until it is completed.`}
                </Alert>
            )}

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Review details">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Patient",
                                    value: patientLabel(review),
                                },
                                {
                                    label: completed
                                        ? "Was due"
                                        : "Next due date",
                                    value: day(review.dueOn),
                                },
                                {
                                    label: "Last review",
                                    value: review.lastReviewOn
                                        ? day(review.lastReviewOn)
                                        : "None yet",
                                },
                                {
                                    label: "Review cycle",
                                    value:
                                        wordOf(REVIEW_CYCLE, review.cycle) ||
                                        NOT_RECORDED,
                                },
                                {
                                    label: "Review completed",
                                    value: completed ? "Yes" : "No",
                                },
                                {
                                    label: "Scheduled by",
                                    value:
                                        review.scheduledByName || NOT_RECORDED,
                                },
                            ]}
                        />
                    </SectionCard>

                    {completed ? (
                        <CompletedCard review={review} />
                    ) : (
                        <Can permission="CLINICAL_MANAGEMENT.write">
                            <CompleteCard review={review} />
                        </Can>
                    )}
                </div>

                <div className="flex flex-col gap-6">
                    {mayWrite && !completed ? (
                        <SettingsCard now={review} />
                    ) : (
                        <SavedSettingsCard review={review} />
                    )}
                    <HistoryCard title="Event log" history={history} />
                </div>
            </div>
        </div>
    );
}

function CompletedCard({ review }: { review: Review }) {
    return (
        <SectionCard title="Completion note">
            <LabelledBlock label="Review note">
                <NoteBlock className="min-h-30">
                    {review.reviewNote || NOT_RECORDED}
                </NoteBlock>
            </LabelledBlock>
            <DetailGrid
                columns={2}
                items={[
                    {
                        label: "Completed by",
                        value: review.completedByName || NOT_RECORDED,
                    },
                    { label: "Completed at", value: when(review.completedAt) },
                ]}
            />
        </SectionCard>
    );
}

/** Saving the note completes the review (AC-19). */
function CompleteCard({ review }: { review: Review }) {
    const queryClient = useQueryClient();
    const completing = useMutation(
        clinicalMutations.completeReview(queryClient, review.id),
    );
    const save = async (note: string) => {
        const result = await decide({
            read: () => clinicalApi.review(review.id),
            takenBy: now =>
                now.review.status === "COMPLETED"
                    ? decidedBy(now.review.completedByName, now.history)
                    : null,
            show: now => showRecord(queryClient, "reviews", review.id, now),
            send: () => completing.mutateAsync(note),
            recheck: () => askAgain(queryClient, "reviews"),
        });
        if (result === "saved")
            notify.success(
                "Review completed",
                review.cycle
                    ? `The next one is due ${formatDate(nextDueFrom(todayInLagos(), review.cycle))}.`
                    : "The next one is now scheduled.",
            );
        return result;
    };
    return (
        <SectionCard title="Complete this review">
            <NoteForm
                label="Review Note"
                placeholder="Summarize the review and any follow-up actions…"
                hint="Saving this note completes the review and schedules the next one."
                min={DECISION_NOTE_MIN}
                requiredMessage="Enter a review note"
                submitLabel="Complete Review"
                onSave={save}
            />
        </SectionCard>
    );
}

/** What a reader sees, and everyone once the review is completed. */
function SavedSettingsCard({ review }: { review: Review }) {
    return (
        <SectionCard title="Schedule settings">
            <DetailGrid
                columns={1}
                items={[
                    {
                        label: "Overdue alert threshold",
                        value: `${plural(review.overdueAfterDays, "day", "days")} past due date`,
                    },
                    { label: "Notes", value: review.notes || NOT_RECORDED },
                ]}
            />
        </SectionCard>
    );
}

const same = (a: Review, b: Review) =>
    a.dueOn === b.dueOn &&
    a.overdueAfterDays === b.overdueAfterDays &&
    (a.notes ?? "") === (b.notes ?? "");

function SettingsCard({ now }: { now: Review }) {
    const queryClient = useQueryClient();
    const clash = useClash();
    const saving = useMutation(
        clinicalMutations.updateReview(queryClient, now.id),
    );
    const [opened, setOpened] = React.useState(now);

    const save = async (settings: ReviewSettings) => {
        const latest = await checkClash({
            read: () => clinicalApi.review(now.id),
            found: ({ review }) =>
                review.status === "COMPLETED"
                    ? "reload"
                    : same(review, opened)
                      ? "none"
                      : "ask",
            ask: clash.ask,
            reload: fresh => {
                void showRecord(queryClient, "reviews", now.id, fresh);
                setOpened(fresh.review);
            },
        });
        if (!latest) return "kept";
        const { patientId, cycle } = latest.review;
        if (!patientId || !cycle) {
            // The API needs both sent back, so this record cannot be saved.
            notify.error(
                "Nothing was saved",
                "This review has no patient or cycle recorded.",
            );
            return "kept";
        }
        const result = await sendOnce(
            async () => {
                const saved = await saving.mutateAsync({
                    patientId,
                    cycle,
                    ...settings, // ASSUMED: empty notes clear the saved ones.
                });
                setOpened(saved.review);
            },
            () => askAgain(queryClient, "reviews"),
        );
        if (result === "saved")
            notify.success(
                "Settings saved",
                `This review is due ${formatDate(settings.dueOn)}.`,
            );
        return result;
    };
    const { formik, changed } = useReviewSettingsController({
        opened,
        onSave: save,
    });
    // Follow newer values until something is typed.
    if (!formik.dirty && !formik.isSubmitting && !same(opened, now))
        setOpened(now);

    const submit = (
        <SubmitButton formik={formik} variant="secondary">
            <SaveIcon data-icon="inline-start" aria-hidden="true" />
            Save settings
        </SubmitButton>
    );

    return (
        <SectionCard title="Schedule settings">
            <DetailGrid
                columns={1}
                items={[
                    {
                        label: "Review cycle",
                        value: wordOf(REVIEW_CYCLE, now.cycle) || NOT_RECORDED,
                    },
                ]}
            />
            <Form formik={formik} className="flex flex-col gap-5">
                <DateField
                    label="Due date"
                    required
                    minDate={todayInLagos()}
                    field={formik.getFieldProps("dueOn")}
                    meta={formik.getFieldMeta("dueOn")}
                    helpers={formik.getFieldHelpers("dueOn")}
                />
                <TextField
                    label="Overdue alert threshold"
                    inputMode="numeric"
                    suffix="days past due date"
                    required
                    field={formik.getFieldProps("overdueDays")}
                    meta={formik.getFieldMeta("overdueDays")}
                />
                <TextareaField
                    label="Notes (Optional)"
                    maxLength={SCHEDULE_NOTES_MAX}
                    field={formik.getFieldProps("notes")}
                    meta={formik.getFieldMeta("notes")}
                />
                <div className="flex justify-end">
                    {changed ? (
                        submit
                    ) : (
                        <DisabledReason reason={NO_CHANGES}>
                            {submit}
                        </DisabledReason>
                    )}
                </div>
            </Form>
            <ClashDialog {...clash.dialog} />
        </SectionCard>
    );
}
