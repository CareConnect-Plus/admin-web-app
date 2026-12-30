"use client";

import { StatusBadge } from "@/features/finance/components/FinanceBits";
import {
    DetailColumns,
    PersonLine,
} from "@/features/patients/components/PatientBits";
import {
    formatPhone,
    fullName,
    GENDERS,
    maskNin,
    PATIENT_STATUS,
} from "@/features/patients/patientLabels";
import type { Patient } from "@/features/patients/types";
import {
    DetailCard,
    Details,
} from "@/features/training/components/TrainingBits";
import { formatDate, formatDateTime, formatTime } from "@/lib/format";

/** Overview (Figma nodes 4458:48556 and 4458:48704). */
export function OverviewTab({ patient }: { patient: Patient }) {
    const { contact, assessment, discharge } = patient;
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
                                    value: fullName(patient),
                                },
                                {
                                    label: "Email address",
                                    value: patient.email,
                                },
                                {
                                    label: "Date of birth",
                                    value: formatDate(patient.birthDate),
                                },
                                {
                                    label: "Phone number",
                                    value: formatPhone(patient.phone),
                                },
                                { label: "NIN", value: maskNin(patient.nin) },
                                {
                                    label: "Gender",
                                    value: GENDERS[patient.gender],
                                },
                                {
                                    label: "Home Address",
                                    value: patient.address,
                                },
                                {
                                    label: "Status",
                                    value: (
                                        <StatusBadge
                                            status={patient.status}
                                            styles={PATIENT_STATUS}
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
                                { label: "Full name", value: contact.name },
                                {
                                    label: "Relationship",
                                    value: contact.relationship,
                                },
                                {
                                    label: "Phone number",
                                    value: formatPhone(contact.phone),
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
                                    value: (
                                        <PersonLine
                                            person={patient.supervisor}
                                        />
                                    ),
                                    wide: true,
                                },
                                {
                                    label: "Initial intake assessment",
                                    value: patient.intakeNotes,
                                    wide: true,
                                },
                            ]}
                        />
                    </DetailCard>
                </>
            }
            side={
                <>
                    {discharge && (
                        <DetailCard title="Discharge details">
                            <Details
                                columns={2}
                                items={[
                                    {
                                        label: "Discharge reason",
                                        value: discharge.reason,
                                        wide: true,
                                    },
                                    {
                                        label: "Discharge date",
                                        value: formatDate(discharge.date),
                                        wide: true,
                                    },
                                    {
                                        label: "Discharge summary note",
                                        value: discharge.note,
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
                                    value: formatDateTime(patient.registeredAt),
                                    wide: true,
                                },
                                {
                                    label: "Registered by",
                                    value: `${patient.registeredBy.name} • ${patient.registeredBy.role}`,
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
                                    value: (
                                        <PersonLine
                                            person={patient.supervisor}
                                        />
                                    ),
                                    wide: true,
                                },
                            ]}
                        />
                        <p className="text-muted-foreground text-sm leading-[normal]">
                            {assessment
                                ? `Assessment completed on ${formatDate(assessment.completedAt)} at ${formatTime(assessment.completedAt)}.`
                                : `Notification sent on ${formatDate(patient.notifiedAt)} at ${formatTime(patient.notifiedAt)}. The formal assessment has not been completed.`}
                        </p>
                    </DetailCard>
                </>
            }
        />
    );
}
