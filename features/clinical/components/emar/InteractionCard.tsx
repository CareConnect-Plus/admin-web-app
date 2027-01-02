"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Form } from "@/components/form/form";
import { RadioCardField } from "@/components/form/radio-card-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { DetailGrid, SectionCard } from "@/components/patterns/page";
import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import { clinicalApi } from "@/features/clinical/api/clinicalApi";
import {
    askAgain,
    clinicalMutations,
    showRecord,
} from "@/features/clinical/api/clinicalQueries";
import {
    LabelledBlock,
    NOT_RECORDED,
    NoteBlock,
    ToneText,
    clinicalStyle,
    patientLabel,
    when,
} from "@/features/clinical/components/ClinicalBits";
import { useInteractionController } from "@/features/clinical/hooks/useInteractionController";
import { decide, decidedBy } from "@/features/clinical/lib/saving";
import { CLINICAL_NOTE_MAX } from "@/features/clinical/rules";
import type {
    DoseDetail,
    Interaction,
    InteractionInput,
} from "@/features/clinical/types";
import { Can } from "@/features/permissions/components/Can";
import { notify } from "@/lib/notify";

/** Where the clinician's decision stands. */
export const INTERACTION_STATUS: Record<Interaction["status"], StatusStyle> = {
    PENDING: { label: "Awaiting a clinician’s decision", tone: "danger" },
    APPROVED: { label: "Approved by a clinician", tone: "success" },
    WITHHOLD: { label: "Withheld by a clinician", tone: "warning" },
};

const warningOf = ({ warnings }: Interaction) =>
    warnings || "No warning text recorded";

/**
 * The drug interaction a carer's entry raised (spec 0011 AC-11, AC-12): the
 * warning, then the form while nobody has decided, or the decision.
 */
export function InteractionCard({
    detail,
    interaction,
}: {
    detail: DoseDetail;
    interaction: Interaction;
}) {
    const { label, tone } = clinicalStyle(
        INTERACTION_STATUS,
        interaction.status,
    );
    return (
        <SectionCard title="Interaction review">
            <DetailGrid
                columns={2}
                items={[
                    {
                        label: "Decision",
                        value: <ToneText tone={tone}>{label}</ToneText>,
                    },
                    {
                        label: "Flag raised",
                        value: when(interaction.flaggedAt),
                    },
                ]}
            />
            <LabelledBlock label="Interaction warning">
                <NoteBlock className="min-h-0 text-sm wrap-break-word">
                    {warningOf(interaction)}
                </NoteBlock>
            </LabelledBlock>
            {interaction.carerNote && (
                // ASSUMED: this is what the carer wrote.
                <LabelledBlock label="Carer's note">
                    <NoteBlock className="min-h-0 text-sm wrap-break-word">
                        {interaction.carerNote}
                    </NoteBlock>
                </LabelledBlock>
            )}
            {interaction.status === "PENDING" ? (
                <Can permission="CLINICAL_MANAGEMENT.write">
                    <DecisionForm detail={detail} interaction={interaction} />
                </Can>
            ) : (
                <>
                    <LabelledBlock label="Review note">
                        <NoteBlock className="wrap-break-word">
                            {interaction.reviewNote || NOT_RECORDED}
                        </NoteBlock>
                    </LabelledBlock>
                    <DetailGrid
                        columns={2}
                        items={[
                            {
                                label: "Decided by",
                                value: interaction.reviewedBy || NOT_RECORDED,
                            },
                            {
                                label: "Decided at",
                                value: when(interaction.reviewedAt),
                            },
                        ]}
                    />
                </>
            )}
        </SectionCard>
    );
}

function DecisionForm({
    detail: { dose },
    interaction,
}: {
    detail: DoseDetail;
    interaction: Interaction;
}) {
    const queryClient = useQueryClient();
    const [confirming, setConfirming] = React.useState(false);
    const deciding = useMutation(
        clinicalMutations.decideInteraction(queryClient, dose.id),
    );

    const save = async (input: InteractionInput) => {
        const result = await decide({
            read: () => clinicalApi.dose(dose.id),
            takenBy: now =>
                now.interaction?.status === "PENDING"
                    ? null
                    : decidedBy(now.interaction?.reviewedBy, now.history),
            show: now => showRecord(queryClient, "emar", dose.id, now),
            send: () => deciding.mutateAsync(input),
            recheck: () => askAgain(queryClient, "emar"),
        });
        if (result === "saved")
            notify.success(
                input.decision === "APPROVED"
                    ? "Dose approved"
                    : "Dose withheld",
                "Your decision and note go to the carer.",
            );
        return result;
    };

    const { formik, isLoading, onConfirm } = useInteractionController({
        onApprove: () => setConfirming(true),
        onSave: save,
    });

    // Nobody can approve a dose without knowing who or what it is for.
    const unnamed = !dose.medication || !(dose.patientName || dose.patientCode);

    return (
        <>
            <Form formik={formik} className="flex flex-col gap-5">
                <RadioCardField
                    label="Your decision"
                    required
                    bordered
                    columns={2}
                    options={[
                        {
                            value: "APPROVED",
                            label: "Approve the dose",
                            description: unnamed
                                ? "The patient or medication is not recorded, so this dose can only be withheld."
                                : "The carer can give this dose.",
                            disabled: unnamed,
                        },
                        {
                            value: "WITHHOLD",
                            label: "Withhold the dose",
                            description: "The carer must not give this dose.",
                        },
                    ]}
                    field={formik.getFieldProps("decision")}
                    meta={formik.getFieldMeta("decision")}
                    helpers={formik.getFieldHelpers("decision")}
                />
                <TextareaField
                    label="Review Note"
                    placeholder="Summarize your assessment and any follow-up needed…"
                    hint="This note goes to the carer."
                    required
                    maxLength={CLINICAL_NOTE_MAX}
                    field={formik.getFieldProps("note")}
                    meta={formik.getFieldMeta("note")}
                />
                <div className="flex justify-end">
                    <SubmitButton formik={formik} loading={isLoading} size="lg">
                        Save decision
                    </SubmitButton>
                </div>
            </Form>
            <ConfirmDialog
                open={confirming}
                onOpenChange={setConfirming}
                tone="warning"
                title="Approve this dose?"
                description={
                    <>
                        {`The carer will be able to give ${dose.medication ?? NOT_RECORDED} to ${patientLabel(dose)}.`}
                        <span className="text-foreground mt-3 block font-medium wrap-break-word whitespace-pre-line">
                            {`Warning: ${warningOf(interaction)}`}
                        </span>
                    </>
                }
                confirmLabel="Approve dose"
                onConfirm={onConfirm}
            />
        </>
    );
}
