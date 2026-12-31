"use client";

import * as React from "react";

import { Form } from "@/components/form/form";
import { RadioCardField } from "@/components/form/radio-card-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Button } from "@/components/ui/button";
import { FILL_FIRST } from "@/features/patients/components/FormDialog";
import { ToneBadge } from "@/features/patients/components/PatientBits";
import { NOTE_MAX } from "@/features/patients/hooks/useHealthRecordController";
import {
    useReviewUpdateController,
    type ReviewDecision,
} from "@/features/patients/hooks/useReviewUpdateController";
import { fullName, severityStyle } from "@/features/patients/patientLabels";
import type {
    Allergy,
    AllergyConflict,
    Patient,
    Severity,
} from "@/features/patients/types";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Review Patient Update (Figma nodes 4458:49797 and 4458:49852). */
export function ReviewUpdateSheet({
    patient,
    allergy,
    conflict,
    open,
    onOpenChange,
    onSave,
    returnFocusTo,
}: {
    patient: Patient;
    allergy: Allergy;
    conflict: AllergyConflict;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSave: (decision: ReviewDecision, note: string) => Promise<void>;
    returnFocusTo: React.RefObject<HTMLElement | null>;
}) {
    const formId = React.useId();
    const { formik, filled } = useReviewUpdateController({
        onSave: async (decision, note) => {
            await onSave(decision, note);
            onOpenChange(false);
        },
    });
    const setOpen = (next: boolean) => {
        if (formik.isSubmitting) return;
        onOpenChange(next);
        if (!next) formik.resetForm();
    };
    const submit = (
        <SubmitButton
            formik={formik}
            form={formId}
            size="lg"
            className="font-semibold"
        >
            Confirm Decision
        </SubmitButton>
    );
    const reviewer = patient.health.updatedBy;

    return (
        <SideSheet
            open={open}
            onOpenChange={setOpen}
            title="Review Patient Update"
            titleClassName="font-bold leading-[normal]"
            description={
                <span className="text-base leading-[normal]">
                    {`${fullName(patient)} · ${patient.code}`}
                </span>
            }
            returnFocusTo={returnFocusTo}
            footerClassName="grid grid-cols-2 gap-3 border-t-0 py-6"
            footer={
                <>
                    <Button
                        variant="secondary"
                        size="lg"
                        className="font-semibold"
                        disabled={formik.isSubmitting}
                        onClick={() => setOpen(false)}
                    >
                        Cancel
                    </Button>
                    {filled ? (
                        submit
                    ) : (
                        <DisabledReason reason={FILL_FIRST}>
                            {submit}
                        </DisabledReason>
                    )}
                </>
            }
        >
            <div className="flex flex-col gap-6">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Version
                        title="Current clinical record"
                        source="Clinician-authored · In use"
                        sourceClassName="text-success"
                        name={allergy.name}
                        severity={allergy.severity}
                        reaction={allergy.reaction}
                        by={
                            reviewer
                                ? `${reviewer.name} · ${reviewer.role}`
                                : "Clinical team"
                        }
                        at={allergy.recordedAt}
                    />
                    <Version
                        title="Patient submission"
                        source="Patient-authored"
                        sourceClassName="text-info"
                        name={allergy.name}
                        severity={conflict.severity}
                        reaction={conflict.reaction}
                        by={`${conflict.by} · Patient & Family App`}
                        at={conflict.at}
                    />
                </div>
                <Form id={formId} formik={formik} className="gap-6">
                    <RadioCardField
                        label="Review decision"
                        bordered
                        options={[
                            {
                                value: "KEEP",
                                label: "Keep clinical information",
                                description: `Retain “${severityStyle(allergy.severity).label}” and mark the patient submission as reviewed.`,
                            },
                            {
                                value: "USE_PATIENT",
                                label: "Use patient information after verification",
                                description: `Update the severity to “${severityStyle(conflict.severity).label}”. It will be recorded as clinician-authored under your name.`,
                            },
                        ]}
                        className="[&_[role=radiogroup]>div:has([data-checked])]:border-primary gap-4 [&_[role=radio]]:mt-0.5 [&_[role=radio]]:size-4.5 [&_[role=radiogroup]]:gap-5 [&_[role=radiogroup]>div]:rounded-md [&_label_span_span:first-child]:text-base [&_label_span_span:first-child]:leading-[normal] [&>label]:text-base [&>label]:leading-[normal]"
                        field={formik.getFieldProps("decision")}
                        meta={formik.getFieldMeta("decision")}
                        helpers={formik.getFieldHelpers("decision")}
                    />
                    <TextareaField
                        label="Review note"
                        placeholder="Explain your decision"
                        maxLength={NOTE_MAX}
                        className="gap-2 **:data-[slot=textarea]:min-h-35.75 **:data-[slot=textarea]:rounded-sm **:data-[slot=textarea]:px-3 [&>label]:text-base [&>label]:leading-[normal]"
                        field={formik.getFieldProps("note")}
                        meta={formik.getFieldMeta("note")}
                    />
                </Form>
            </div>
        </SideSheet>
    );
}

function Version({
    title,
    source,
    sourceClassName,
    name,
    severity,
    reaction,
    by,
    at,
}: {
    title: string;
    source: string;
    sourceClassName: string;
    name: string;
    severity: Severity | null;
    reaction: string;
    by: string;
    at: string;
}) {
    const titleId = React.useId();
    return (
        <section
            aria-labelledby={titleId}
            className="border-border flex flex-col gap-4 rounded-md border px-4 py-5 text-sm leading-[normal]"
        >
            <div className="flex flex-col gap-2">
                <h3
                    id={titleId}
                    className="text-foreground text-lg leading-[normal] font-semibold"
                >
                    {title}
                </h3>
                <span className={cn("leading-[normal]", sourceClassName)}>
                    {source}
                </span>
            </div>
            <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-foreground text-base leading-[normal] font-semibold">
                        {name}
                    </span>
                    <ToneBadge style={severityStyle(severity)} />
                </div>
                <span className="text-foreground leading-[normal]">
                    {`Reported reaction: ${reaction}`}
                </span>
            </div>
            <span className="text-muted-foreground flex flex-col leading-[normal]">
                <span>{by}</span>
                <span>{formatDateTime(at)}</span>
            </span>
        </section>
    );
}
