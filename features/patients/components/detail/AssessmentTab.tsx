"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HistoryIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    patientsMutations,
    patientsQueries,
} from "@/features/patients/api/patientsQueries";
import { EmptyCard } from "@/features/patients/components/detail/EmptyCard";
import {
    DetailColumns,
    GreyBox,
    PatientAction,
    personOf,
    PersonLine,
} from "@/features/patients/components/PatientBits";
import { Loaded } from "@/features/patients/components/PatientGate";
import { orNotProvided } from "@/features/patients/patientLabels";
import type {
    AssessmentRow,
    AssessmentView,
    PatientDetail,
} from "@/features/patients/types";
import {
    DetailCard,
    Details,
} from "@/features/training/components/TrainingBits";
import { formatDate, formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";

/** Assessment: waiting (Figma node 4676:100258) or recorded (4676:100324). */
export function AssessmentTab({ patient }: { patient: PatientDetail }) {
    const query = useQuery(patientsQueries.assessment(patient.id));
    return (
        <Loaded query={query} label="the assessment">
            {view =>
                view.assessment ? (
                    <Recorded view={view} assessment={view.assessment} />
                ) : (
                    <Waiting patient={patient} view={view} />
                )
            }
        </Loaded>
    );
}

function Waiting({
    patient,
    view,
}: {
    patient: PatientDetail;
    view: AssessmentView;
}) {
    const queryClient = useQueryClient();
    const reminder = useMutation(
        patientsMutations.remindAssessment(queryClient, patient.id),
    );
    const remind = () =>
        reminder.mutate(undefined, {
            onSuccess: () =>
                notify.success(
                    "Reminder sent",
                    `${view.supervisorName ?? "The supervisor"} has been reminded to complete the assessment.`,
                ),
        });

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
                                    <PersonLine
                                        person={personOf(view.supervisorName)}
                                    />
                                ),
                                wide: true,
                            },
                            {
                                label: "Notification sent",
                                value: view.supervisorNotifiedAt
                                    ? formatDateTime(view.supervisorNotifiedAt)
                                    : "Not sent yet",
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
                            loading={reminder.isPending}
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

function Recorded({
    view,
    assessment,
}: {
    view: AssessmentView;
    assessment: AssessmentRow;
}) {
    const { physical, social, medicationReview, cognitive } =
        assessment.data ?? {};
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
                                    <PersonLine
                                        person={personOf(view.supervisorName)}
                                    />
                                ),
                            },
                            {
                                label: "Assessment Date",
                                value: formatDate(
                                    assessment.assessedOn ??
                                        assessment.createdAt,
                                ),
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
                            {
                                label: "Mobility",
                                value: orNotProvided(physical?.mobility),
                            },
                            {
                                label: "Personal care needs",
                                value: orNotProvided(
                                    physical?.personalCareNeeds,
                                ),
                            },
                            {
                                label: "Continence",
                                value: orNotProvided(physical?.continence),
                                wide: true,
                            },
                        ]}
                    />
                    <GreyBox label="Intake observations">
                        {orNotProvided(physical?.observations)}
                    </GreyBox>
                </DetailCard>
                <DetailCard title="Social assessment">
                    <Details
                        columns={2}
                        items={[
                            {
                                label: "Living environment",
                                value: orNotProvided(social?.livingEnvironment),
                            },
                            {
                                label: "Living arrangement",
                                value: orNotProvided(social?.livingArrangement),
                            },
                            {
                                label: "Home accessibility",
                                value: orNotProvided(social?.homeAccessibility),
                                wide: true,
                            },
                            {
                                label: "Family/Social support",
                                value: orNotProvided(social?.familySupport),
                                wide: true,
                            },
                            {
                                label: "Safeguarding concerns",
                                value: orNotProvided(
                                    social?.safeguardingConcerns,
                                ),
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
                                value: orNotProvided(
                                    medicationReview?.currentMedications,
                                ),
                                wide: true,
                            },
                            {
                                label: "Known allergies",
                                value: orNotProvided(
                                    medicationReview?.allergies,
                                ),
                                wide: true,
                            },
                        ]}
                    />
                </DetailCard>
                <DetailCard title="Cognitive assessment" className="self-start">
                    <Details
                        columns={2}
                        items={[
                            {
                                label: "Orientation",
                                value: orNotProvided(cognitive?.orientation),
                                wide: true,
                            },
                            {
                                label: "Memory",
                                value: orNotProvided(cognitive?.memory),
                                wide: true,
                            },
                            {
                                label: "Communication",
                                value: orNotProvided(cognitive?.communication),
                                wide: true,
                            },
                        ]}
                    />
                </DetailCard>
            </div>
        </div>
    );
}
