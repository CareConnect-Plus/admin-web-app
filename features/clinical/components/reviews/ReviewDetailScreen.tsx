"use client";

import * as React from "react";
import { notFound } from "next/navigation";
import { SaveIcon } from "lucide-react";

import { CheckboxField } from "@/components/form/checkbox-field";
import { Form } from "@/components/form/form";
import { RadioGroupField } from "@/components/form/radio-group-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import {
    LabelledBlock,
    NoteBlock,
    clinicalBreadcrumb,
    nowIso,
    wait,
} from "@/features/clinical/components/ClinicalBits";
import { REVIEW_STATUS } from "@/features/clinical/components/clinicalStatus";
import { CYCLE_OPTIONS } from "@/features/clinical/components/reviews/ScheduleReviewDialog";
import {
    useReviewNoteController,
    type ReviewNoteValues,
} from "@/features/clinical/hooks/useReviewNoteController";
import {
    useReviewSettingsController,
    type ReviewSettings,
} from "@/features/clinical/hooks/useReviewSettingsController";
import { nextDueFrom } from "@/features/clinical/lib/reviewDates";
import { CLINICAL_MANAGER } from "@/features/clinical/stubs/people";
import {
    REVIEW_CYCLES,
    REVIEW_NOTE_MAX,
    findReview,
    type ReviewSchedule,
} from "@/features/clinical/stubs/reviews";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatDateTime, formatTime } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = clinicalBreadcrumb(
    { label: "Clinical reviews", href: "/clinical/reviews" },
    "Clinical review detail",
);

/**
 * One patient's review schedule (spec 0011): when it is due, the completion
 * note, the schedule settings and the event log. UI only.
 */
export function ReviewDetailScreen({ id }: { id: string }) {
    const initial = findReview(id); // STUB: becomes the review query
    if (!initial) notFound();
    return <ReviewDetail initial={initial} />;
}

function ReviewDetail({ initial }: { initial: ReviewSchedule }) {
    // STUB: the server's record after each action, kept locally.
    const [review, setReview] = React.useState(initial);
    const completed = review.status === "COMPLETED";
    const cycle = REVIEW_CYCLES[review.cycle].label;

    const saveNote = async ({ note, complete }: ReviewNoteValues) => {
        await wait(500); // STUB: becomes the review note mutation
        const at = nowIso();
        if (!complete) {
            setReview(current => ({
                ...current,
                notes: note,
                events: [
                    {
                        title: "Review note added",
                        at,
                        by: CLINICAL_MANAGER.name,
                    },
                    ...current.events,
                ],
            }));
            notify.success("Note saved", "The review note is saved.");
            return;
        }
        setReview(current => ({
            ...current,
            status: "COMPLETED",
            completionNote: note,
            completedBy: CLINICAL_MANAGER,
            completedAt: at,
            lastReviewAt: at,
            nextDueAt: nextDueFrom(new Date(at), current.cycle).toISOString(),
            events: [
                {
                    title: `${cycle} review completed`,
                    at,
                    by: CLINICAL_MANAGER.name,
                },
                ...current.events,
            ],
        }));
        notify.success(
            "Review completed",
            `${review.patient.name}’s review is complete.`,
        );
    };

    const saveSettings = async (settings: ReviewSettings) => {
        await wait(500); // STUB: becomes the schedule settings mutation
        setReview(current => ({
            ...current,
            cycle: settings.cycle,
            overdueAfterDays: settings.overdueDays,
        }));
        notify.success(
            "Settings saved",
            `${review.patient.name} is now on a ${REVIEW_CYCLES[settings.cycle].label.toLowerCase()} review cycle.`,
        );
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={review.patient.name}
                titleAddon={
                    <StatusBadge
                        status={review.status}
                        styles={REVIEW_STATUS}
                    />
                }
                description={`Patient ${review.patient.code} · Clinical review details`}
                breadcrumb={BREADCRUMB}
            />

            {review.status === "OVERDUE" && (
                <Alert tone="danger" title="Review overdue">
                    {`Due ${formatDate(review.nextDueAt)}. This review is flagged on the Clinical Manager dashboard until it is completed.`}
                </Alert>
            )}

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Review details">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Next due date",
                                    value: formatDate(review.nextDueAt),
                                },
                                {
                                    label: "Last review",
                                    value: review.lastReviewAt
                                        ? formatDate(review.lastReviewAt)
                                        : "None yet",
                                },
                                { label: "Review cycle", value: cycle },
                                {
                                    label: "Review completed",
                                    value: completed ? "Yes" : "No",
                                },
                            ]}
                        />
                    </SectionCard>

                    {completed ? (
                        <SectionCard title="Completion note">
                            <LabelledBlock label="Review note">
                                <NoteBlock className="min-h-30">
                                    {review.completionNote}
                                </NoteBlock>
                            </LabelledBlock>
                            <DetailGrid
                                columns={2}
                                items={[
                                    {
                                        label: "Completed by",
                                        value:
                                            review.completedBy &&
                                            `${review.completedBy.name} · ${review.completedBy.role}`,
                                    },
                                    {
                                        label: "Completed at",
                                        value:
                                            review.completedAt &&
                                            formatDateTime(review.completedAt),
                                    },
                                ]}
                            />
                        </SectionCard>
                    ) : (
                        <Can permission="CLINICAL_MANAGEMENT.write">
                            <NoteCard onSave={saveNote} />
                        </Can>
                    )}
                </div>

                <div className="flex flex-col gap-6">
                    <SettingsCard
                        settings={{
                            cycle: review.cycle,
                            overdueDays: review.overdueAfterDays,
                        }}
                        onSave={saveSettings}
                    />

                    <SectionCard title="Event log">
                        {review.events.length === 0 ? (
                            <p className="text-muted-foreground text-sm">
                                No reviews recorded yet.
                            </p>
                        ) : (
                            <ol className="flex flex-col gap-5">
                                {review.events.map(event => (
                                    <li
                                        key={`${event.title}-${event.at}`}
                                        className="flex flex-col gap-1"
                                    >
                                        <span className="text-foreground text-base font-medium">
                                            {event.title}
                                        </span>
                                        <span className="text-subtle-foreground text-sm">
                                            {`${formatDate(event.at)} · ${formatTime(event.at)}`}
                                        </span>
                                        <span className="text-subtle-foreground text-sm">
                                            {`${event.title.endsWith("completed") ? "Completed" : "Recorded"} by ${event.by}`}
                                        </span>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </SectionCard>
                </div>
            </div>
        </div>
    );
}

function NoteCard({
    onSave,
}: {
    onSave: (values: ReviewNoteValues) => Promise<void>;
}) {
    const { formik, isLoading } = useReviewNoteController({ onSave });
    return (
        <SectionCard title="Completion note">
            <Form formik={formik} className="flex flex-col gap-5">
                <TextareaField
                    label="Review Note"
                    placeholder="Summarize the review and any follow-up actions…"
                    required
                    maxLength={REVIEW_NOTE_MAX}
                    field={formik.getFieldProps("note")}
                    meta={formik.getFieldMeta("note")}
                />
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <CheckboxField
                        label="Mark as complete"
                        field={formik.getFieldProps({
                            name: "complete",
                            type: "checkbox",
                        })}
                        meta={formik.getFieldMeta("complete")}
                    />
                    <SubmitButton formik={formik} loading={isLoading} size="lg">
                        Save note
                    </SubmitButton>
                </div>
            </Form>
        </SectionCard>
    );
}

function SettingsCard({
    settings,
    onSave,
}: {
    settings: ReviewSettings;
    onSave: (settings: ReviewSettings) => Promise<void>;
}) {
    const { formik, isLoading, changed } = useReviewSettingsController({
        settings,
        onSave,
    });

    const submit = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            variant="secondary"
            ariaDisabled={!changed}
        >
            <SaveIcon data-icon="inline-start" aria-hidden="true" />
            Save settings
        </SubmitButton>
    );

    return (
        <SectionCard title="Schedule settings">
            <Form formik={formik} className="flex flex-col gap-5">
                <RadioGroupField
                    label="Review cycle"
                    columns={2}
                    options={CYCLE_OPTIONS}
                    field={formik.getFieldProps("cycle")}
                    meta={formik.getFieldMeta("cycle")}
                    helpers={formik.getFieldHelpers("cycle")}
                />
                <TextField
                    label="Overdue alert threshold"
                    inputMode="numeric"
                    suffix="days past due date"
                    field={formik.getFieldProps("overdueDays")}
                    meta={formik.getFieldMeta("overdueDays")}
                />
                <Can permission="CLINICAL_MANAGEMENT.write">
                    <div className="flex justify-end">
                        {changed ? (
                            submit
                        ) : (
                            <DisabledReason reason="No changes yet">
                                {submit}
                            </DisabledReason>
                        )}
                    </div>
                </Can>
            </Form>
        </SectionCard>
    );
}
