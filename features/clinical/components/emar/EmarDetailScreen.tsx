"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import {
    askAgain,
    clinicalMutations,
    clinicalQueries,
} from "@/features/clinical/api/clinicalQueries";
import {
    HistoryCard,
    NOT_RECORDED,
    PatientLink,
    PersonInline,
    StateBadge,
    ToneText,
    clinicalBreadcrumb,
    clinicalStyle,
    patientLabel,
    plural,
    when,
} from "@/features/clinical/components/ClinicalBits";
import {
    BARCODE_STATUS,
    EMAR_STATUS,
    NO_SCAN,
} from "@/features/clinical/components/clinicalStatus";
import {
    INTERACTION_STATUS,
    InteractionCard,
} from "@/features/clinical/components/emar/InteractionCard";
import { NoteForm } from "@/features/clinical/components/NoteForm";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { sendOnce } from "@/features/clinical/lib/saving";
import { FOLLOW_UP_NOTE_MIN } from "@/features/clinical/rules";
import type { DoseDetail } from "@/features/clinical/types";
import { ROUTES, wordOf } from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import { humanizeEnum } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = clinicalBreadcrumb(
    { label: "eMAR / Medication", href: "/clinical/emar" },
    "eMAR / Medication detail",
);

/**
 * One scheduled dose (spec 0011): what was prescribed, what happened, its
 * barcode scan and oversight, plus the decision a drug interaction needs or
 * the follow up a missed dose needs.
 */
export function EmarDetailScreen({ id }: { id: string }) {
    const query = useQuery(clinicalQueries.dose(id));
    return (
        <RecordPage query={query} label="this dose">
            {detail => <DoseRecord detail={detail} />}
        </RecordPage>
    );
}

function DoseRecord({ detail }: { detail: DoseDetail }) {
    const { dose, interaction, consecutiveMissed, missedLast7Days } = detail;
    const pending = interaction?.status === "PENDING";

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={dose.medication || "Medication not recorded"}
                titleAddon={
                    <StateBadge styles={EMAR_STATUS} value={dose.status} />
                }
                description={[patientLabel(dose), dose.visitRef]
                    .filter(Boolean)
                    .join("  /  ")}
                breadcrumb={BREADCRUMB}
                actions={
                    <PatientLink patientId={dose.patientId} tab="emar">
                        Open patient eMAR
                    </PatientLink>
                }
            />

            {dose.status === "MISSED" && consecutiveMissed >= 2 && (
                <Alert
                    tone="danger"
                    title={`${consecutiveMissed} consecutive missed doses`}
                >
                    {`${plural(missedLast7Days, "dose was", "doses were")} missed in the last 7 days for this medication. Review the reason and record a follow-up.`}
                </Alert>
            )}
            {pending && (
                <Alert
                    tone="danger"
                    title="Drug interaction requires a clinician’s decision"
                >
                    Other visit activities may continue. The dose stays blocked
                    until a clinician approves or withholds it.
                </Alert>
            )}

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Medication details">
                        <DetailGrid
                            columns={2}
                            items={[
                                { label: "Patient", value: patientLabel(dose) },
                                {
                                    label: "Visit reference",
                                    value: dose.visitRef || NOT_RECORDED,
                                },
                                {
                                    label: "Medication",
                                    value: dose.medication || NOT_RECORDED,
                                },
                                {
                                    label: "Dosage",
                                    value: dose.dosage || NOT_RECORDED,
                                },
                                {
                                    label: "Route",
                                    value:
                                        wordOf(ROUTES, dose.route) ||
                                        NOT_RECORDED,
                                },
                                {
                                    label: "Medication schedule",
                                    value: detail.frequency || NOT_RECORDED,
                                },
                                {
                                    label: "Scheduled dose",
                                    value: when(dose.scheduledAt),
                                },
                                {
                                    label: "Administering carer",
                                    value: dose.carerName || NOT_RECORDED,
                                },
                                {
                                    label: "Instructions",
                                    value: detail.instructions || NOT_RECORDED,
                                },
                            ]}
                        />
                    </SectionCard>

                    <AdministrationCard detail={detail} />
                    {interaction && (
                        <InteractionCard
                            detail={detail}
                            interaction={interaction}
                        />
                    )}
                    {dose.status === "MISSED" && (
                        <FollowUpCard detail={detail} />
                    )}
                    {dose.status === "PENDING" && <OutstandingStepsCard />}
                </div>

                <div className="flex flex-col gap-6">
                    <BarcodeCard detail={detail} />
                    <SectionCard title="Medication oversight">
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Medication interaction",
                                    value: <Oversight detail={detail} />,
                                },
                            ]}
                        />
                        <hr className="border-border" />
                        <dl className="grid grid-cols-2 gap-4">
                            <Stat
                                label="Missed in last 7 days"
                                value={missedLast7Days}
                            />
                            <Stat
                                label="Consecutive misses"
                                value={consecutiveMissed}
                            />
                        </dl>
                    </SectionCard>
                    <HistoryCard history={detail.history} />
                </div>
            </div>
        </div>
    );
}

function Oversight({ detail: { interaction } }: { detail: DoseDetail }) {
    if (!interaction) return <>No interaction flagged</>;
    const { label, tone } = clinicalStyle(
        INTERACTION_STATUS,
        interaction.status,
    );
    return <ToneText tone={tone}>{label}</ToneText>;
}

function BarcodeCard({
    detail: { dose, verificationMethod, barcodeIssue },
}: {
    detail: DoseDetail;
}) {
    const { label, tone } = clinicalStyle(BARCODE_STATUS, dose.barcodeStatus);
    return (
        <SectionCard title="Barcode verification">
            <DetailGrid
                columns={1}
                items={[
                    {
                        label: "Medication packaging · EAN/GS1",
                        value: dose.barcodeStatus ? (
                            <ToneText tone={tone}>{label}</ToneText>
                        ) : (
                            NO_SCAN
                        ),
                    },
                    ...(verificationMethod
                        ? [
                              {
                                  label: "Checked by",
                                  value: humanizeEnum(verificationMethod),
                              },
                          ]
                        : []),
                    ...(barcodeIssue
                        ? [{ label: "Barcode issue", value: barcodeIssue }]
                        : []),
                ]}
            />
        </SectionCard>
    );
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

function AdministrationCard({ detail: { dose } }: { detail: DoseDetail }) {
    const given = dose.status === "ADMINISTERED";
    return (
        <SectionCard title="Administration record">
            <DetailGrid
                columns={2}
                items={[
                    {
                        label: "Dose administered",
                        value: given
                            ? "Yes"
                            : dose.status === "PENDING"
                              ? "No, not yet recorded"
                              : "No",
                    },
                    {
                        label: "Administration time",
                        value: given
                            ? when(dose.recordedAt)
                            : "Not administered",
                    },
                    ...(given && dose.carerName
                        ? [
                              {
                                  label: "Recorded by",
                                  value: <PersonInline name={dose.carerName} />,
                              },
                          ]
                        : []),
                ]}
            />
        </SectionCard>
    );
}

/** A missed dose takes as many follow up notes as it needs (AC-13). */
function FollowUpCard({ detail: { dose } }: { detail: DoseDetail }) {
    const queryClient = useQueryClient();
    const saving = useMutation(
        clinicalMutations.followUp(queryClient, dose.id),
    );
    const save = async (note: string) => {
        const result = await sendOnce(
            () => saving.mutateAsync(note),
            () => askAgain(queryClient, "emar"),
        );
        if (result === "saved")
            notify.success("Follow-up saved", "It is now in the history.");
        return result;
    };
    return (
        <SectionCard title="Missed dose follow-up">
            <DetailGrid
                columns={1}
                items={[
                    {
                        label: "Reason",
                        value: dose.reason || "No reason recorded",
                    },
                ]}
            />
            <Can permission="CLINICAL_MANAGEMENT.write">
                <NoteForm
                    label="Record Follow-up Action"
                    placeholder="Describe what was done and who was contacted, if applicable…"
                    min={FOLLOW_UP_NOTE_MIN}
                    requiredMessage="Describe the follow-up action"
                    submitLabel="Save Follow-up"
                    onSave={save}
                />
            </Can>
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

function OutstandingStepsCard() {
    return (
        <SectionCard title="Outstanding steps">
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
