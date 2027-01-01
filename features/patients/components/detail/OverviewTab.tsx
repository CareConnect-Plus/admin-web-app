"use client";

import {
    DetailColumns,
    DotBadge,
    nameOf,
    personOf,
    PersonLine,
} from "@/features/patients/components/PatientBits";
import {
    DISCHARGE_REASONS,
    formatPhone,
    GENDERS,
    maskNin,
    orNotProvided,
    PATIENT_STATUS,
    styleOf,
    wordOf,
} from "@/features/patients/patientLabels";
import type { PatientDetail } from "@/features/patients/types";
import {
    DetailCard,
    Details,
} from "@/features/training/components/TrainingBits";
import { formatDate, formatDateTime } from "@/lib/format";

/** Overview (Figma nodes 4458:48556 and 4458:48704). */
export function OverviewTab({ patient }: { patient: PatientDetail }) {
    const supervisor = <PersonLine person={personOf(patient.supervisorName)} />;
    return (
        <DetailColumns
            main={
                <>
                    <DetailCard title="Personal information">
                        <Details
                            columns={2}
                            items={[
                                {
                                    label: "Full name",
                                    value: nameOf(patient),
                                },
                                {
                                    label: "Email address",
                                    value: orNotProvided(patient.email),
                                },
                                {
                                    label: "Date of birth",
                                    value: patient.dateOfBirth
                                        ? formatDate(patient.dateOfBirth)
                                        : "Not provided",
                                },
                                {
                                    label: "Phone number",
                                    value: orNotProvided(
                                        formatPhone(patient.phone ?? ""),
                                    ),
                                },
                                {
                                    label: "NIN",
                                    value: patient.ninMasked
                                        ? maskNin(patient.ninMasked)
                                        : "Not provided",
                                },
                                {
                                    label: "Gender",
                                    value: orNotProvided(
                                        wordOf(GENDERS, patient.gender),
                                    ),
                                },
                                {
                                    label: "Home Address",
                                    value: orNotProvided(patient.address),
                                },
                                {
                                    label: "Status",
                                    value: (
                                        <DotBadge
                                            style={styleOf(
                                                PATIENT_STATUS,
                                                patient.careStatus,
                                            )}
                                        />
                                    ),
                                },
                            ]}
                        />
                    </DetailCard>
                    <DetailCard title="Emergency contact">
                        <Details
                            columns={3}
                            items={[
                                {
                                    label: "Full name",
                                    value: orNotProvided(
                                        patient.emergencyContactName,
                                    ),
                                },
                                {
                                    label: "Relationship",
                                    value: orNotProvided(
                                        patient.emergencyContactRelationship,
                                    ),
                                },
                                {
                                    label: "Phone number",
                                    value: orNotProvided(
                                        formatPhone(
                                            patient.emergencyContactPhone ?? "",
                                        ),
                                    ),
                                },
                            ]}
                        />
                    </DetailCard>
                    <DetailCard title="Care assignment">
                        <Details
                            columns={2}
                            items={[
                                {
                                    label: "Assigned supervisor",
                                    value: supervisor,
                                    wide: true,
                                },
                                {
                                    label: "Initial intake assessment",
                                    value: (
                                        <span className="whitespace-pre-line">
                                            {orNotProvided(patient.intakeNotes)}
                                        </span>
                                    ),
                                    wide: true,
                                },
                            ]}
                        />
                    </DetailCard>
                </>
            }
            side={
                <>
                    {patient.careStatus === "INACTIVE_CARE" && (
                        <DetailCard title="Discharge details">
                            <Details
                                columns={2}
                                items={[
                                    {
                                        label: "Discharge reason",
                                        value: orNotProvided(
                                            wordOf(
                                                DISCHARGE_REASONS,
                                                patient.dischargeReason,
                                            ),
                                        ),
                                        wide: true,
                                    },
                                    {
                                        label: "Discharge date",
                                        value: patient.dischargeDate
                                            ? formatDate(patient.dischargeDate)
                                            : "Not provided",
                                        wide: true,
                                    },
                                    {
                                        label: "Discharge summary note",
                                        value: orNotProvided(
                                            patient.dischargeSummary,
                                        ),
                                        wide: true,
                                    },
                                ]}
                            />
                        </DetailCard>
                    )}
                    <DetailCard title="Registration details">
                        <Details
                            columns={2}
                            items={[
                                {
                                    label: "Registration date",
                                    value: patient.registeredAt
                                        ? formatDateTime(patient.registeredAt)
                                        : "Not recorded",
                                    wide: true,
                                },
                                {
                                    label: "Registered by",
                                    value:
                                        [
                                            patient.registeredByName,
                                            patient.registeredByRole,
                                        ]
                                            .filter(Boolean)
                                            .join(" • ") || "Not recorded",
                                    wide: true,
                                },
                            ]}
                        />
                    </DetailCard>
                    <DetailCard title="Assessment details">
                        <Details
                            columns={2}
                            items={[
                                {
                                    label: "Supervisor",
                                    value: supervisor,
                                    wide: true,
                                },
                            ]}
                        />
                        <p className="text-muted-foreground text-sm leading-[normal]">
                            {assessmentText(patient)}
                        </p>
                    </DetailCard>
                </>
            }
        />
    );
}

function assessmentText({ assessedOn, supervisorNotifiedAt }: PatientDetail) {
    if (assessedOn) return `Assessment completed on ${formatDate(assessedOn)}.`;
    return supervisorNotifiedAt
        ? `Notification sent on ${formatDateTime(supervisorNotifiedAt)}. The formal assessment has not been completed.`
        : "The formal assessment has not been completed.";
}
