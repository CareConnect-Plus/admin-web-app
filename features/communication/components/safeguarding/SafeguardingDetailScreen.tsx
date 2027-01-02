"use client";

import * as React from "react";
import { notFound } from "next/navigation";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    LabelledBlock,
    NoteBlock,
    nowIso,
    wait,
} from "@/features/clinical/components/ClinicalBits";
import {
    CLINICAL_MANAGER,
    patientLabel,
} from "@/features/communication/stubs/people";
import {
    REVIEW_PROGRESS,
    SAFEGUARDING_STATUS,
    safeguardingBreadcrumb,
} from "@/features/communication/components/communicationStatus";
import { useResolveFlagController } from "@/features/communication/hooks/useResolveFlagController";
import {
    REVIEW_NOTE_MAX,
    SOURCE_LABEL,
    findFlag,
    type SafeguardingFlag,
} from "@/features/communication/stubs/safeguarding";
import {
    AuditList,
    NotYet,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatDateTime, formatTime } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = safeguardingBreadcrumb("Safeguarding detail");

/**
 * One safeguarding flag (spec 0015): what was raised, the review and sign
 * off, its resolution and event log. Only a sign off resolves it. UI only.
 */
export function SafeguardingDetailScreen({ flagRef }: { flagRef: string }) {
    const initial = findFlag(flagRef); // STUB: becomes the flag query
    if (!initial) notFound();
    return <FlagDetail initial={initial} />;
}

function FlagDetail({ initial }: { initial: SafeguardingFlag }) {
    // STUB: the server's record after each action, kept locally.
    const [flag, setFlag] = React.useState(initial);
    const resolved = flag.status === "RESOLVED";

    const startReview = async () => {
        await wait(300); // STUB: becomes the start review mutation
        setFlag(current => ({
            ...current,
            status: "UNDER_REVIEW",
            events: [
                {
                    title: `Marked under review by ${CLINICAL_MANAGER.name}`,
                    at: nowIso(),
                },
                ...current.events,
            ],
        }));
        notify.success(
            "Marked as under review",
            `${flag.ref} is now under review.`,
        );
    };

    const resolve = async (note: string) => {
        await wait(600); // STUB: becomes the resolve mutation
        const at = nowIso();
        setFlag(current => ({
            ...current,
            status: "RESOLVED",
            reviewNote: note,
            resolvedBy: CLINICAL_MANAGER,
            resolvedAt: at,
            events: [
                { title: `Resolved by ${CLINICAL_MANAGER.name}`, at },
                ...current.events,
            ],
        }));
        notify.success(
            "Flag resolved successfully",
            `Resolved by ${CLINICAL_MANAGER.name} on ${formatDate(at)} at ${formatTime(at)}. This record is retained permanently.`,
        );
    };

    const resolvedBy =
        flag.resolvedBy && `${flag.resolvedBy.name} · ${flag.resolvedBy.role}`;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={flag.ref}
                titleAddon={
                    <StatusBadge
                        status={flag.status}
                        styles={SAFEGUARDING_STATUS}
                    />
                }
                description={`${flag.patient.name} · Patient · Flagged ${formatDate(flag.raisedAt)} at ${formatTime(flag.raisedAt)}`}
                breadcrumb={BREADCRUMB}
            />

            {/* Shown in every state, as in the Figma frames. */}
            <Alert tone="neutral" title="Open until formally signed off">
                Adding notes or reviewing an incident does not resolve it. Only
                a Clinical Manager can sign off.
            </Alert>

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Flag details">
                        <DetailGrid
                            columns={2}
                            items={[
                                { label: "Flag ID", value: flag.ref },
                                {
                                    label: "Visit reference",
                                    value: flag.visitRef,
                                },
                                {
                                    label: "Patient",
                                    value: patientLabel(flag.patient),
                                },
                                {
                                    label: "Source",
                                    value: `${SOURCE_LABEL[flag.source.kind]} · ${flag.source.ref}`,
                                },
                                {
                                    label: "Raised by (carer)",
                                    value: flag.raisedBy.name,
                                },
                                {
                                    label: "Date and time raised",
                                    value: formatDateTime(flag.raisedAt),
                                },
                            ]}
                        />
                        <LabelledBlock label="Incident description">
                            <p className="text-foreground text-base text-pretty">
                                {flag.description}
                            </p>
                        </LabelledBlock>
                    </SectionCard>

                    {resolved ? (
                        <SectionCard title="Review and resolve">
                            <LabelledBlock label="Review note">
                                <NoteBlock className="min-h-30">
                                    {flag.reviewNote}
                                </NoteBlock>
                            </LabelledBlock>
                            <DetailGrid
                                columns={2}
                                items={[
                                    { label: "Resolved by", value: resolvedBy },
                                    {
                                        label: "Resolved at",
                                        value:
                                            flag.resolvedAt &&
                                            formatDateTime(flag.resolvedAt),
                                    },
                                ]}
                            />
                        </SectionCard>
                    ) : (
                        <Can permission="CLINICAL_MANAGEMENT.write">
                            <ResolveCard
                                underReview={flag.status === "UNDER_REVIEW"}
                                onStartReview={startReview}
                                onResolve={resolve}
                            />
                        </Can>
                    )}
                </div>

                <div className="flex flex-col gap-6">
                    <SectionCard title="Resolution status">
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Review progress",
                                    value: REVIEW_PROGRESS[flag.status],
                                },
                                {
                                    label: "Resolved by",
                                    value: resolvedBy ?? "Not resolved",
                                },
                                {
                                    label: "Resolved at",
                                    value: flag.resolvedAt ? (
                                        formatDateTime(flag.resolvedAt)
                                    ) : (
                                        <NotYet label="Not resolved" />
                                    ),
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Event log">
                        <AuditList
                            items={flag.events.map(event => ({
                                title: event.title,
                                at: `${formatDate(event.at)} · ${formatTime(event.at)}`,
                            }))}
                        />
                    </SectionCard>
                </div>
            </div>
        </div>
    );
}

/**
 * Review and resolve: the review note, then either "Mark as Under Review"
 * (open) or Cancel (under review) beside Resolve Flag. Resolve Flag looks
 * greyed out until a note is written, as in the Figma, but stays focusable
 * and says why.
 */
function ResolveCard({
    underReview,
    onStartReview,
    onResolve,
}: {
    underReview: boolean;
    onStartReview: () => Promise<void>;
    onResolve: (note: string) => Promise<void>;
}) {
    const [starting, setStarting] = React.useState(false);
    const reviewId = React.useId();
    const { formik, isLoading, isEmpty } = useResolveFlagController({
        onResolve,
    });

    const submit = (
        <SubmitButton formik={formik} loading={isLoading} size="lg">
            Resolve Flag
        </SubmitButton>
    );

    return (
        <SectionCard title="Review and resolve">
            <Form formik={formik} className="flex flex-col gap-5">
                <TextareaField
                    label="Review Note"
                    placeholder="Record your findings, actions taken and how the incident was resolved…"
                    required
                    maxLength={REVIEW_NOTE_MAX}
                    field={formik.getFieldProps("note")}
                    meta={formik.getFieldMeta("note")}
                />
                <div className="flex flex-wrap items-center justify-between gap-4">
                    {underReview ? (
                        <span />
                    ) : (
                        <label
                            htmlFor={reviewId}
                            className="text-foreground flex items-center gap-2 text-sm"
                        >
                            <Checkbox
                                id={reviewId}
                                checked={starting}
                                disabled={starting || isLoading}
                                onCheckedChange={async checked => {
                                    if (!checked) return;
                                    setStarting(true);
                                    try {
                                        await onStartReview();
                                    } finally {
                                        setStarting(false);
                                    }
                                }}
                            />
                            Mark as Under Review
                        </label>
                    )}
                    <div className="flex items-center gap-3">
                        {underReview && (
                            <Button
                                variant="secondary"
                                size="lg"
                                disabled={isLoading}
                                onClick={() => formik.resetForm()}
                            >
                                Cancel
                            </Button>
                        )}
                        {isEmpty ? (
                            <DisabledReason reason="Write a review note first">
                                {submit}
                            </DisabledReason>
                        ) : (
                            submit
                        )}
                    </div>
                </div>
            </Form>
        </SectionCard>
    );
}
