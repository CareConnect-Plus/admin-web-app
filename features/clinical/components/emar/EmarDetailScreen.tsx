"use client";

import * as React from "react";
import { notFound } from "next/navigation";
import { ArrowRightIcon } from "lucide-react";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import type { BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    EventList,
    LabelledBlock,
    NoteBlock,
    PersonInline,
    ToneText,
    clinicalBreadcrumb,
    comingSoon,
    nowIso,
    plural,
    wait,
} from "@/features/clinical/components/ClinicalBits";
import {
    BARCODE_LABEL,
    EMAR_STATUS,
} from "@/features/clinical/components/clinicalStatus";
import { useClinicalNoteController } from "@/features/clinical/hooks/useClinicalNoteController";
import {
    CLINICAL_NOTE_MAX,
    FOLLOW_UP_NOTE_MIN,
    INTERACTION_NOTE_MIN,
    awaitsAcknowledgement,
    findEmarEntry,
    type BarcodeStatus,
    type EmarEntry,
} from "@/features/clinical/stubs/emar";
import {
    CLINICAL_MANAGER,
    patientLabel,
} from "@/features/clinical/stubs/people";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = clinicalBreadcrumb(
    { label: "eMAR / Medication", href: "/clinical/emar" },
    "eMAR / Medication detail",
);

const BARCODE_TONE: Record<BarcodeStatus, BadgeTone> = {
    VERIFIED: "success",
    NOT_VERIFIED: "warning",
    NONE: "neutral",
    PENDING: "warning",
};

/**
 * One scheduled dose (spec 0011): what was prescribed, what happened, its
 * barcode scan and oversight, plus the follow up a missed dose needs or the
 * acknowledgement a drug interaction needs. UI only.
 */
export function EmarDetailScreen({ id }: { id: string }) {
    const initial = findEmarEntry(id); // STUB: becomes the eMAR entry query
    if (!initial) notFound();
    return <EmarDetail initial={initial} />;
}

function EmarDetail({ initial }: { initial: EmarEntry }) {
    // STUB: the server's record after each action, kept locally.
    const [entry, setEntry] = React.useState(initial);
    const visit = `${entry.visitRef} · ${formatDate(entry.visitDate)}`;

    const log = (title: string, patch: Partial<EmarEntry>) =>
        setEntry(current => ({
            ...current,
            ...patch,
            audit: [
                { title, at: nowIso(), by: CLINICAL_MANAGER.name },
                ...current.audit,
            ],
        }));

    const saveFollowUp = async (note: string) => {
        await wait(500); // STUB: becomes the missed dose follow up mutation
        log("Missed dose follow-up recorded", { followUpNote: note });
        notify.success(
            "Follow-up saved",
            `The follow-up for ${entry.patient.name}’s ${entry.medication} is recorded.`,
        );
    };

    const acknowledge = async (note: string) => {
        if (!entry.interaction) return;
        await wait(600); // STUB: becomes the acknowledge interaction mutation
        log("Interaction acknowledged", {
            interaction: { ...entry.interaction, reviewNote: note },
        });
        notify.success(
            "Interaction acknowledged",
            "The carer can now continue the eMAR entry under your instruction.",
        );
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={entry.medication}
                titleAddon={
                    <StatusBadge status={entry.status} styles={EMAR_STATUS} />
                }
                description={`${patientLabel(entry.patient)}  /  ${visit}`}
                breadcrumb={BREADCRUMB}
                actions={
                    <Button
                        size="lg"
                        onClick={() => comingSoon("The patient eMAR")}
                    >
                        View patient eMAR
                        <ArrowRightIcon
                            data-icon="inline-end"
                            aria-hidden="true"
                        />
                    </Button>
                }
            />

            {entry.status === "MISSED" && entry.consecutiveMisses >= 2 && (
                <Alert
                    tone="danger"
                    title={`${entry.consecutiveMisses} consecutive missed doses`}
                >
                    {`${plural(entry.missedLast7Days, "dose was", "doses were")} missed in the last 7 days for this medication. Review the reason and record a follow-up.`}
                </Alert>
            )}

            {awaitsAcknowledgement(entry) && (
                <Alert
                    tone="danger"
                    title="Drug interaction requires clinician acknowledgement"
                >
                    Other visit activities may continue. If no clinician is
                    available, the eMAR entry stays blocked and unresolved until
                    one acknowledges the flag.
                </Alert>
            )}

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Medication details">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Patient",
                                    value: patientLabel(entry.patient),
                                },
                                { label: "Visit reference", value: visit },
                                {
                                    label: "Medication",
                                    value: entry.medication,
                                },
                                {
                                    label: "Medication schedule",
                                    value: entry.schedule,
                                },
                                {
                                    label: "Scheduled dose",
                                    value: formatDateTime(entry.scheduledAt),
                                },
                                {
                                    label: "Administering carer",
                                    value: entry.carer?.name ?? "Not assigned",
                                },
                            ]}
                        />
                    </SectionCard>

                    <AdministrationCard entry={entry} />

                    {entry.status === "MISSED" && (
                        <FollowUpCard entry={entry} onSave={saveFollowUp} />
                    )}
                    {entry.status === "BLOCKED" && entry.interaction && (
                        <InteractionCard entry={entry} onSave={acknowledge} />
                    )}
                    {entry.status === "PENDING" && (
                        <OutstandingStepsCard entry={entry} />
                    )}
                </div>

                <div className="flex flex-col gap-6">
                    <SectionCard title="Barcode verification">
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Medication packaging · EAN/GS1",
                                    value: (
                                        <ToneText
                                            tone={BARCODE_TONE[entry.barcode]}
                                        >
                                            {BARCODE_LABEL[entry.barcode]}
                                        </ToneText>
                                    ),
                                },
                            ]}
                        />
                        <p className="text-subtle-foreground text-sm">
                            {barcodeHelp(entry)}
                        </p>
                    </SectionCard>

                    <SectionCard title="Medication oversight">
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Medication interaction",
                                    value: oversight(entry),
                                },
                            ]}
                        />
                        <hr className="border-border" />
                        <dl className="grid grid-cols-2 gap-4">
                            <Stat
                                label="Missed in last 7 days"
                                value={entry.missedLast7Days}
                            />
                            <Stat
                                label="Consecutive misses"
                                value={entry.consecutiveMisses}
                            />
                        </dl>
                    </SectionCard>

                    <SectionCard title="Audit history">
                        <EventList
                            items={entry.audit.map(item => ({
                                title: item.title,
                                detail: `${formatDateTime(item.at)} · ${item.by}`,
                            }))}
                        />
                    </SectionCard>
                </div>
            </div>
        </div>
    );
}

function barcodeHelp(entry: EmarEntry) {
    switch (entry.barcode) {
        case "VERIFIED":
            return entry.scannedAt
                ? `Scanned ${formatDateTime(entry.scannedAt)}`
                : "The packaging matched the prescription.";
        case "NOT_VERIFIED":
            return "The scanned packaging did not match the prescribed medication.";
        case "NONE":
            return "No packaging barcode was scanned for this dose.";
        case "PENDING":
            return "Waiting for the carer to scan the packaging.";
    }
}

function oversight(entry: EmarEntry) {
    if (!entry.interaction) return "No active block";
    if (entry.interaction.reviewNote === null) {
        return (
            <ToneText tone="danger">
                Awaiting clinician acknowledgement
            </ToneText>
        );
    }
    return <ToneText tone="success">Acknowledged by a clinician</ToneText>;
}

function Stat({ label, value }: { label: string; value: number }) {
    return (
        <div className="flex flex-col gap-1">
            <dt className="text-subtle-foreground order-2 text-sm">{label}</dt>
            <dd className="text-foreground order-1 text-lg font-semibold tabular-nums">
                {value}
            </dd>
        </div>
    );
}

function AdministrationCard({ entry }: { entry: EmarEntry }) {
    const pending = entry.status === "PENDING";
    const given = entry.administeredAt !== null;
    return (
        <SectionCard title="Administration record">
            <DetailGrid
                columns={2}
                items={[
                    {
                        label: "Dose administered",
                        value: given
                            ? "Yes"
                            : pending
                              ? "No — not yet recorded"
                              : "No",
                    },
                    {
                        label: "Administration timestamp",
                        value: entry.administeredAt
                            ? formatDateTime(entry.administeredAt)
                            : pending
                              ? "Not yet recorded"
                              : "Not administered",
                    },
                    ...(entry.carer && !pending && entry.status !== "BLOCKED"
                        ? [
                              {
                                  label: "Recorded by",
                                  value: <PersonInline person={entry.carer} />,
                              },
                          ]
                        : []),
                ]}
            />
        </SectionCard>
    );
}

function FollowUpCard({
    entry,
    onSave,
}: {
    entry: EmarEntry;
    onSave: (note: string) => Promise<void>;
}) {
    const { formik, isLoading } = useClinicalNoteController({
        min: FOLLOW_UP_NOTE_MIN,
        max: CLINICAL_NOTE_MAX,
        requiredMessage: "Describe the follow-up action",
        onSave,
    });
    const recorded = entry.followUpNote !== null;

    return (
        <SectionCard title="Missed dose follow-up">
            <DetailGrid
                columns={1}
                items={[
                    {
                        label: "Reason",
                        value: entry.missedReason ?? "No reason recorded",
                    },
                    {
                        label: "Follow-up status",
                        value: recorded ? (
                            <ToneText tone="success">
                                Closed · follow-up recorded
                            </ToneText>
                        ) : (
                            <ToneText tone="warning">
                                Open · needs clinical review
                            </ToneText>
                        ),
                    },
                ]}
            />
            {recorded ? (
                <LabelledBlock label="Review note">
                    <NoteBlock className="min-h-30">
                        {entry.followUpNote}
                    </NoteBlock>
                </LabelledBlock>
            ) : (
                <Can permission="CLINICAL_MANAGEMENT.write">
                    <Form formik={formik} className="flex flex-col gap-4">
                        <TextareaField
                            label="Record Follow-up Action"
                            placeholder="Describe what was done and who was contacted, if applicable…"
                            required
                            maxLength={CLINICAL_NOTE_MAX}
                            field={formik.getFieldProps("note")}
                            meta={formik.getFieldMeta("note")}
                        />
                        <div className="flex justify-end">
                            <SubmitButton
                                formik={formik}
                                loading={isLoading}
                                size="lg"
                            >
                                Save Follow-up
                            </SubmitButton>
                        </div>
                    </Form>
                </Can>
            )}
        </SectionCard>
    );
}

function InteractionCard({
    entry,
    onSave,
}: {
    entry: EmarEntry;
    onSave: (note: string) => Promise<void>;
}) {
    const { formik, isLoading } = useClinicalNoteController({
        min: INTERACTION_NOTE_MIN,
        max: CLINICAL_NOTE_MAX,
        requiredMessage: "Enter a review note before acknowledging",
        onSave,
    });
    const interaction = entry.interaction;
    if (!interaction) return null;

    return (
        <SectionCard title="Interaction review">
            <DetailGrid
                columns={2}
                items={[
                    {
                        label: "Potential interaction",
                        value: interaction.drugs,
                    },
                    {
                        label: "Flag raised",
                        value: `${formatDateTime(interaction.flaggedAt)} · ${interaction.stage}`,
                    },
                ]}
            />
            <LabelledBlock label="Interaction Description">
                <NoteBlock className="min-h-0 text-sm">
                    {interaction.description}
                </NoteBlock>
            </LabelledBlock>
            <LabelledBlock label="Potential Risks">
                <NoteBlock className="min-h-0 text-sm">
                    <ul className="list-disc pl-5">
                        {interaction.risks.map(risk => (
                            <li key={risk}>{risk}</li>
                        ))}
                    </ul>
                </NoteBlock>
            </LabelledBlock>
            {interaction.reviewNote !== null ? (
                <LabelledBlock label="Review note">
                    <NoteBlock className="min-h-30">
                        {interaction.reviewNote}
                    </NoteBlock>
                </LabelledBlock>
            ) : (
                <Can permission="CLINICAL_MANAGEMENT.write">
                    <Form formik={formik} className="flex flex-col gap-4">
                        <TextareaField
                            label="Review Note"
                            placeholder="Summarize your assessment and any follow-up needed…"
                            required
                            maxLength={CLINICAL_NOTE_MAX}
                            field={formik.getFieldProps("note")}
                            meta={formik.getFieldMeta("note")}
                        />
                        <div className="flex justify-end">
                            <SubmitButton
                                formik={formik}
                                loading={isLoading}
                                size="lg"
                            >
                                Acknowledge Interaction
                            </SubmitButton>
                        </div>
                    </Form>
                </Can>
            )}
        </SectionCard>
    );
}

const STEPS = [
    {
        title: "Verify the packaging barcode",
        text: "Scan the EAN/GS1 barcode on the medication packaging.",
    },
    {
        title: "Record the dose outcome",
        text: "The carer records whether the dose was given and the administration time if given.",
    },
];

function OutstandingStepsCard({ entry }: { entry: EmarEntry }) {
    return (
        <SectionCard title="Outstanding steps">
            <DetailGrid
                columns={1}
                items={[{ label: "Visit status", value: entry.visitStatus }]}
            />
            <ol className="flex flex-col gap-4">
                {STEPS.map((step, index) => (
                    <li key={step.title} className="flex items-start gap-3">
                        <span
                            aria-hidden="true"
                            className="bg-warning-tint text-warning flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                        >
                            {index + 1}
                        </span>
                        <span className="flex flex-col gap-0.5">
                            <span className="text-foreground text-sm font-semibold">
                                {step.title}
                            </span>
                            <span className="text-subtle-foreground text-sm">
                                {step.text}
                            </span>
                        </span>
                    </li>
                ))}
            </ol>
        </SectionCard>
    );
}
