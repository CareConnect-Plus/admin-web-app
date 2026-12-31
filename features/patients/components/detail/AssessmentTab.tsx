"use client";

import * as React from "react";
import { HistoryIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyCard } from "@/features/patients/components/detail/EmptyCard";
import {
    DetailColumns,
    GreyBox,
    PatientAction,
    PersonLine,
} from "@/features/patients/components/PatientBits";
import { formatPhone } from "@/features/patients/patientLabels";
import { changePatientStub } from "@/features/patients/stubs/patients";
import type { Assessment, Patient } from "@/features/patients/types";
import {
    DetailCard,
    Details,
} from "@/features/training/components/TrainingBits";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";

/** Assessment: waiting (Figma node 4676:100258) or recorded (4676:100324). */
export function AssessmentTab({ patient }: { patient: Patient }) {
    return patient.assessment ? (
        <Recorded patient={patient} assessment={patient.assessment} />
    ) : (
        <Waiting patient={patient} />
    );
}

function Waiting({ patient }: { patient: Patient }) {
    const [sending, setSending] = React.useState(false);
    const remind = async () => {
        setSending(true);
        await changePatientStub(patient.id, p => ({
            ...p,
            notifiedAt: new Date().toISOString(),
        })); // STUB: becomes the send reminder mutation
        setSending(false);
        notify.success(
            "Reminder sent",
            `${patient.supervisor.name} has been reminded to complete the assessment.`,
        );
    };

    return (
        <DetailColumns
            main={
                <EmptyCard
                    title="Assessment not yet completed"
                    text="The assigned supervisor has not started the patient's assessment. Once started, assessment details will appear here."
                />
            }
            side={
                <DetailCard
                    title="Intake assessment"
                    description="The formal assessment is not yet complete."
                >
                    <Details
                        columns={2}
                        items={[
                            {
                                label: "Assigned supervisor",
                                value: (
                                    <PersonLine person={patient.supervisor} />
                                ),
                                wide: true,
                            },
                            {
                                label: "Notification sent",
                                value: formatDateTime(patient.notifiedAt),
                                wide: true,
                            },
                            {
                                label: "Assessment status",
                                value: "Awaiting supervisor assessment",
                                wide: true,
                            },
                        ]}
                    />
                    <PatientAction patient={patient}>
                        <Button
                            variant="secondary"
                            size="sm"
                            loading={sending}
                            onClick={remind}
                            className="self-end font-semibold"
                        >
                            <HistoryIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                                className="text-muted-foreground size-5"
                            />
                            Send reminder
                        </Button>
                    </PatientAction>
                </DetailCard>
            }
        />
    );
}

/** Bold names with a muted line under each, as in Medication review. */
function NamedList({ items }: { items: { name: string; detail: string }[] }) {
    if (items.length === 0) return "None recorded";
    return (
        <span className="flex flex-col gap-3">
            {items.map(item => (
                <span key={item.name} className="flex flex-col gap-1.5">
                    <span>{item.name}</span>
                    <span className="text-muted-foreground text-sm leading-[normal] font-normal">
                        {item.detail}
                    </span>
                </span>
            ))}
        </span>
    );
}

function Recorded({
    patient,
    assessment,
}: {
    patient: Patient;
    assessment: Assessment;
}) {
    const { contact } = patient;
    return (
        <div className="flex flex-col gap-6">
            <DetailCard
                title="Intake assessment"
                description="Recorded intake information."
            >
                <div className="border-border border-t pt-5">
                    <Details
                        columns={3}
                        items={[
                            {
                                label: "Assigned supervisor",
                                value: (
                                    <PersonLine person={patient.supervisor} />
                                ),
                            },
                            {
                                label: "Assessment Date",
                                value: formatDateTime(assessment.completedAt),
                            },
                            {
                                label: "Assessment Status",
                                value: (
                                    <Badge
                                        tone="success"
                                        className="px-2.5 text-sm font-semibold"
                                    >
                                        Completed
                                    </Badge>
                                ),
                            },
                        ]}
                    />
                </div>
            </DetailCard>
            <div className="grid gap-6 xl:grid-cols-2">
                <DetailCard title="Physical assessment">
                    <Details
                        columns={2}
                        items={[
                            { label: "Mobility", value: assessment.mobility },
                            {
                                label: "Personal care needs",
                                value: assessment.personalCare,
                            },
                            {
                                label: "Continence",
                                value: assessment.continence,
                                wide: true,
                            },
                        ]}
                    />
                    <GreyBox label="Intake observations">
                        {patient.intakeNotes}
                    </GreyBox>
                </DetailCard>
                <DetailCard title="Social assessment">
                    <Details
                        columns={2}
                        items={[
                            {
                                label: "Living environment",
                                value: assessment.environment,
                            },
                            {
                                label: "Living arrangement",
                                value: assessment.arrangement,
                            },
                            {
                                label: "Home accessibility",
                                value: assessment.accessibility,
                                wide: true,
                            },
                            {
                                label: "Family/Social support",
                                value: `${contact.name} · ${formatPhone(contact.phone)} · ${contact.relationship}`,
                                wide: true,
                            },
                            {
                                label: "Safeguarding concerns",
                                value: assessment.safeguarding,
                                wide: true,
                            },
                        ]}
                    />
                </DetailCard>
                <DetailCard title="Medication review" className="self-start">
                    <Details
                        columns={2}
                        items={[
                            {
                                label: "Current medications",
                                value: (
                                    <NamedList items={assessment.medications} />
                                ),
                                wide: true,
                            },
                            {
                                label: "Known allergies",
                                value: (
                                    <NamedList items={assessment.allergies} />
                                ),
                                wide: true,
                            },
                        ]}
                    />
                    <GreyBox label="Observations">
                        {assessment.medicationNotes}
                    </GreyBox>
                </DetailCard>
                <DetailCard title="Cognitive assessment" className="self-start">
                    <Details
                        columns={2}
                        items={[
                            {
                                label: "Orientation",
                                value: assessment.orientation,
                                wide: true,
                            },
                            {
                                label: "Memory",
                                value: assessment.memory,
                                wide: true,
                            },
                            {
                                label: "Communication",
                                value: assessment.communication,
                                wide: true,
                            },
                        ]}
                    />
                </DetailCard>
            </div>
        </div>
    );
}
