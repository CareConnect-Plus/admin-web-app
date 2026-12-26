"use client";

import * as React from "react";
import { notFound } from "next/navigation";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    LabelledBlock,
    NoteBlock,
    clinicalBreadcrumb,
    nowIso,
    wait,
} from "@/features/clinical/components/ClinicalBits";
import {
    INCIDENT_SEVERITY,
    INCIDENT_STATUS,
} from "@/features/clinical/components/clinicalStatus";
import { useClinicalNoteController } from "@/features/clinical/hooks/useClinicalNoteController";
import {
    SIGN_OFF_NOTE_MAX,
    SIGN_OFF_NOTE_MIN,
    findIncident,
    type Incident,
} from "@/features/clinical/stubs/incidents";
import {
    CLINICAL_MANAGER,
    patientLabel,
} from "@/features/clinical/stubs/people";
import {
    AuditList,
    NotYet,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatDateTime, formatTime } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = clinicalBreadcrumb(
    { label: "Incidents", href: "/clinical/incidents" },
    "Incident detail",
);

/**
 * One incident (spec 0011): what happened, the review and sign off, its
 * resolution, safeguarding and audit trail. Only a sign off resolves it.
 * UI only.
 */
export function IncidentDetailScreen({ incidentRef }: { incidentRef: string }) {
    const initial = findIncident(incidentRef); // STUB: becomes the incident query
    if (!initial) notFound();
    return <IncidentDetail initial={initial} />;
}

function IncidentDetail({ initial }: { initial: Incident }) {
    // STUB: the server's record after each action, kept locally.
    const [incident, setIncident] = React.useState(initial);
    const resolved = incident.status === "RESOLVED";

    const startReview = async () => {
        await wait(300); // STUB: becomes the start review mutation
        setIncident(current => ({
            ...current,
            status: "UNDER_REVIEW",
            audit: [
                {
                    title: `Review started by ${CLINICAL_MANAGER.name}`,
                    at: nowIso(),
                },
                ...current.audit,
            ],
        }));
        notify.success(
            "Marked as under review",
            `${incident.ref} is now under review.`,
        );
    };

    const signOff = async (note: string) => {
        await wait(600); // STUB: becomes the sign off mutation
        const at = nowIso();
        setIncident(current => ({
            ...current,
            status: "RESOLVED",
            reviewNote: note,
            signedOffBy: CLINICAL_MANAGER,
            signedOffAt: at,
            audit: [
                { title: `Signed off by ${CLINICAL_MANAGER.name}`, at },
                ...current.audit,
            ],
        }));
        notify.success(
            "Incident signed off successfully",
            `Resolved by ${CLINICAL_MANAGER.name} on ${formatDate(at)} at ${formatTime(at)}. This record is retained permanently.`,
        );
    };

    const severity = INCIDENT_SEVERITY[incident.severity];

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={incident.ref}
                titleAddon={
                    <StatusBadge
                        status={incident.status}
                        styles={INCIDENT_STATUS}
                    />
                }
                description={`${incident.patient.name} · ${incident.type} · Raised ${formatDate(incident.raisedAt)} at ${formatTime(incident.raisedAt)}`}
                breadcrumb={BREADCRUMB}
            />

            {!resolved && (
                <Alert tone="neutral" title="Open until formally signed off">
                    Adding notes or reviewing an incident does not resolve it.
                    Only a Clinical Manager can sign off.
                </Alert>
            )}

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Incident details">
                        <DetailGrid
                            columns={2}
                            items={[
                                { label: "Incident ID", value: incident.ref },
                                {
                                    label: "Visit reference",
                                    value: incident.visitRef,
                                },
                                {
                                    label: "Patient",
                                    value: patientLabel(incident.patient),
                                },
                                {
                                    label: "Incident type",
                                    value: incident.type,
                                },
                                {
                                    label: "Raised by (carer)",
                                    value: incident.raisedBy.name,
                                },
                                {
                                    label: "Date and time raised",
                                    value: formatDateTime(incident.raisedAt),
                                },
                            ]}
                        />
                        <LabelledBlock label="Incident description">
                            <p className="text-foreground text-base text-pretty">
                                {incident.description}
                            </p>
                        </LabelledBlock>
                        <LabelledBlock label="Attachments">
                            <Attachments incident={incident} />
                        </LabelledBlock>
                    </SectionCard>

                    {resolved ? (
                        <SectionCard title="Clinical manager review">
                            <LabelledBlock label="Review note">
                                <NoteBlock className="min-h-30">
                                    {incident.reviewNote}
                                </NoteBlock>
                            </LabelledBlock>
                            <DetailGrid
                                columns={2}
                                items={[
                                    {
                                        label: "Signed off by",
                                        value:
                                            incident.signedOffBy &&
                                            `${incident.signedOffBy.name} · ${incident.signedOffBy.role}`,
                                    },
                                    {
                                        label: "Signed off at",
                                        value:
                                            incident.signedOffAt &&
                                            formatDateTime(
                                                incident.signedOffAt,
                                            ),
                                    },
                                ]}
                            />
                        </SectionCard>
                    ) : (
                        <Can permission="CLINICAL_MANAGEMENT.write">
                            <SignOffCard
                                underReview={incident.status === "UNDER_REVIEW"}
                                onStartReview={startReview}
                                onSignOff={signOff}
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
                                    label: "Severity",
                                    value: (
                                        <Badge tone={severity.tone}>
                                            {severity.label}
                                        </Badge>
                                    ),
                                },
                                {
                                    label: "Review progress",
                                    value: {
                                        OPEN: "Not started",
                                        UNDER_REVIEW: "Under review",
                                        RESOLVED: "Done",
                                    }[incident.status],
                                },
                                {
                                    label: "Signed off by",
                                    value: incident.signedOffBy
                                        ? incident.signedOffBy.name
                                        : "Not signed off",
                                },
                                {
                                    label: "Signed-off timestamp",
                                    value: incident.signedOffAt ? (
                                        formatDateTime(incident.signedOffAt)
                                    ) : (
                                        <NotYet label="Not signed off" />
                                    ),
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Safeguarding">
                        <span>
                            <Badge
                                tone={
                                    incident.safeguardingFlagged
                                        ? "danger"
                                        : "neutral"
                                }
                            >
                                {incident.safeguardingFlagged
                                    ? "Flagged"
                                    : "Not flagged"}
                            </Badge>
                        </span>
                        <p className="text-subtle-foreground text-sm">
                            Safeguarding concerns are automatically flagged for
                            Safeguarding management.
                        </p>
                    </SectionCard>

                    <SectionCard title="Audit history">
                        <AuditList
                            items={incident.audit.map(entry => ({
                                title: entry.title,
                                at: `${formatDate(entry.at)} · ${formatTime(entry.at)}`,
                            }))}
                        />
                    </SectionCard>
                </div>
            </div>
        </div>
    );
}

function Attachments({ incident }: { incident: Incident }) {
    if (incident.attachments.length === 0) {
        return <p className="text-muted-foreground text-sm">No attachments</p>;
    }
    return (
        <ul className="flex flex-col gap-3">
            {incident.attachments.map(file => (
                <li key={file.name} className="flex items-start gap-3">
                    <a
                        href={file.url}
                        target="_blank"
                        rel="noreferrer"
                        className="focus-ring shrink-0 rounded-lg"
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element -- STUB: becomes a signed upload URL */}
                        <img
                            src={file.url}
                            alt={`Attachment ${file.name}`}
                            width={106}
                            height={79}
                            className="h-[79px] w-[106px] rounded-lg object-cover"
                        />
                    </a>
                    <span className="flex flex-col gap-1">
                        <span className="text-subtle-foreground text-sm">
                            {file.name}
                        </span>
                        <span className="text-subtle-foreground text-xs">
                            {`Uploaded by ${file.uploadedBy}`}
                        </span>
                        <span className="text-subtle-foreground text-xs">
                            {formatTime(file.uploadedAt)}
                        </span>
                    </span>
                </li>
            ))}
        </ul>
    );
}

/**
 * Review and sign-off: the review note, then either "Mark as Under Review"
 * (open) or Cancel (under review) beside Sign Off Incident.
 */
function SignOffCard({
    underReview,
    onStartReview,
    onSignOff,
}: {
    underReview: boolean;
    onStartReview: () => Promise<void>;
    onSignOff: (note: string) => Promise<void>;
}) {
    const [starting, setStarting] = React.useState(false);
    const reviewId = React.useId();
    const { formik, isLoading } = useClinicalNoteController({
        min: SIGN_OFF_NOTE_MIN,
        max: SIGN_OFF_NOTE_MAX,
        requiredMessage: "Enter a review note before signing off",
        onSave: onSignOff,
    });

    return (
        <SectionCard title="Review and sign-off">
            <Form formik={formik} className="flex flex-col gap-5">
                <TextareaField
                    label="Clinical manager review note"
                    placeholder="Record your findings, actions taken and how the incident was resolved…"
                    required
                    maxLength={SIGN_OFF_NOTE_MAX}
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
                        <SubmitButton
                            formik={formik}
                            loading={isLoading}
                            size="lg"
                        >
                            Sign Off Incident
                        </SubmitButton>
                    </div>
                </div>
            </Form>
        </SectionCard>
    );
}
