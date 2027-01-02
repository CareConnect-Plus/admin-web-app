"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PaperclipIcon } from "lucide-react";

import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { clinicalApi } from "@/features/clinical/api/clinicalApi";
import {
    askAgain,
    clinicalMutations,
    clinicalQueries,
    showRecord,
} from "@/features/clinical/api/clinicalQueries";
import {
    HistoryCard,
    LabelledBlock,
    NOT_RECORDED,
    NoteBlock,
    StateBadge,
    TextLink,
    clinicalBreadcrumb,
    patientLabel,
    patientTitle,
    when,
} from "@/features/clinical/components/ClinicalBits";
import {
    INCIDENT_SEVERITY,
    INCIDENT_STATUS,
} from "@/features/clinical/components/clinicalStatus";
import { IncidentFlags } from "@/features/clinical/components/incidents/IncidentsScreen";
import { NoteForm } from "@/features/clinical/components/NoteForm";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { decide, decidedBy } from "@/features/clinical/lib/saving";
import { DECISION_NOTE_MIN } from "@/features/clinical/rules";
import type { Attachment, IncidentDetail } from "@/features/clinical/types";
import { Can } from "@/features/permissions/components/Can";
import { useCan } from "@/features/permissions/hooks/useCan";
import { formatFileSize } from "@/features/training/trainingLabels";
import { humanizeEnum } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = clinicalBreadcrumb(
    { label: "Incidents", href: "/clinical/incidents" },
    "Incident detail",
);

/**
 * One incident (spec 0011): what was reported, the review and sign off, its
 * resolution, safeguarding and history. Only a sign off resolves it.
 */
export function IncidentDetailScreen({ id }: { id: string }) {
    const query = useQuery(clinicalQueries.incident(id));
    return (
        <RecordPage query={query} label="this incident">
            {detail => <IncidentRecord detail={detail} />}
        </RecordPage>
    );
}

function IncidentRecord({ detail }: { detail: IncidentDetail }) {
    const { incident } = detail;
    const mayReadVisits = useCan("VISITS_OPERATIONS.read");
    const resolved = incident.status === "RESOLVED";
    const type = incident.category
        ? humanizeEnum(incident.category)
        : NOT_RECORDED;
    const raisedAt = incident.reportedAt ?? incident.occurredAt;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={incident.reference}
                titleAddon={
                    <StateBadge
                        styles={INCIDENT_STATUS}
                        value={incident.status}
                    />
                }
                description={`${patientTitle(incident)} · ${type} · Raised ${when(raisedAt)}`}
                breadcrumb={BREADCRUMB}
            />

            {!resolved && (
                <Alert tone="neutral" title="Open until formally signed off">
                    Marking an incident as under review does not resolve it.
                    Only a sign off does.
                </Alert>
            )}

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Incident details">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Incident ID",
                                    value: incident.reference,
                                },
                                {
                                    label: "Visit reference",
                                    value:
                                        incident.visitId && mayReadVisits ? (
                                            <TextLink
                                                href={`/visits/${encodeURIComponent(incident.visitId)}`}
                                            >
                                                {incident.visitRef ||
                                                    "Open visit"}
                                            </TextLink>
                                        ) : (
                                            incident.visitRef || NOT_RECORDED
                                        ),
                                },
                                {
                                    label: "Patient",
                                    value: patientLabel(incident),
                                },
                                { label: "Incident type", value: type },
                                {
                                    label: "Raised by (carer)",
                                    value:
                                        incident.reportedByName || NOT_RECORDED,
                                },
                                {
                                    label: "Date and time raised",
                                    value: when(raisedAt),
                                },
                                ...(incident.reportedAt && incident.occurredAt
                                    ? [
                                          {
                                              label: "Date and time it happened",
                                              value: when(incident.occurredAt),
                                          },
                                      ]
                                    : []),
                                {
                                    label: "NEWS2 score",
                                    value: detail.news2Score ?? NOT_RECORDED,
                                },
                            ]}
                        />
                        <LabelledBlock label="Incident description">
                            <Words>{detail.description}</Words>
                        </LabelledBlock>
                        <LabelledBlock label="Action taken">
                            <Words>{detail.actionTaken}</Words>
                        </LabelledBlock>
                        <LabelledBlock label="Attachments">
                            <Attachments files={detail.attachments} />
                        </LabelledBlock>
                    </SectionCard>

                    {resolved ? (
                        <SignedOffCard detail={detail} />
                    ) : (
                        <ReviewCard detail={detail} />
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
                                        <StateBadge
                                            styles={INCIDENT_SEVERITY}
                                            value={incident.severity}
                                        />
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
                                ...(incident.escalated || incident.overdue
                                    ? [
                                          {
                                              label: "Needs attention",
                                              value: (
                                                  <IncidentFlags
                                                      incident={incident}
                                                  />
                                              ),
                                          },
                                      ]
                                    : []),
                                {
                                    label: "Signed off by",
                                    value: resolved
                                        ? detail.signedOffByName || NOT_RECORDED
                                        : "Not signed off",
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Safeguarding">
                        <span className="flex flex-wrap items-center gap-2">
                            <Badge
                                tone={
                                    detail.safeguardingRef
                                        ? "danger"
                                        : "neutral"
                                }
                            >
                                {detail.safeguardingRef
                                    ? "Flagged"
                                    : "Not flagged"}
                            </Badge>
                            {detail.safeguardingRef && (
                                <span className="text-foreground text-sm font-medium">
                                    {detail.safeguardingRef}
                                </span>
                            )}
                        </span>
                        <p className="text-subtle-foreground text-sm">
                            Safeguarding concerns are automatically flagged for
                            Safeguarding management.
                        </p>
                    </SectionCard>

                    <HistoryCard history={detail.history} />
                </div>
            </div>
        </div>
    );
}

function Words({ children }: { children: string | null }) {
    return (
        <p className="text-foreground text-base text-pretty wrap-break-word whitespace-pre-line">
            {children || NOT_RECORDED}
        </p>
    );
}

/** The API has no way to open a file yet, so each one is only named. */
function Attachments({ files }: { files: readonly Attachment[] }) {
    if (files.length === 0)
        return <p className="text-muted-foreground text-sm">No attachments</p>;
    return (
        <>
            <ul className="flex flex-col gap-2">
                {files.map(file => (
                    <li key={file.id} className="flex items-center gap-2">
                        <PaperclipIcon
                            aria-hidden="true"
                            className="text-muted-foreground size-4 shrink-0"
                        />
                        <span className="text-foreground min-w-0 text-sm wrap-break-word">
                            {file.fileName || "Unnamed file"}
                        </span>
                        <span className="text-muted-foreground shrink-0 text-sm">
                            {formatFileSize(file.sizeBytes)}
                        </span>
                    </li>
                ))}
            </ul>
            <p className="text-subtle-foreground text-sm">
                Attachments cannot be opened here yet.
            </p>
        </>
    );
}

function SignedOffCard({ detail }: { detail: IncidentDetail }) {
    return (
        <SectionCard title="Clinical manager review">
            <LabelledBlock label="Review note">
                <NoteBlock className="min-h-30">
                    {detail.signOffNote || NOT_RECORDED}
                </NoteBlock>
            </LabelledBlock>
            <DetailGrid
                columns={2}
                items={[
                    {
                        label: "Signed off by",
                        value: detail.signedOffByName || NOT_RECORDED,
                    },
                    {
                        label: "Signed off at",
                        value: when(detail.signedOffAt),
                    },
                ]}
            />
        </SectionCard>
    );
}

/**
 * Review and sign off. Write marks the incident as under review, Configure
 * signs it off, and each works without the other (AC-4).
 */
function ReviewCard({ detail }: { detail: IncidentDetail }) {
    const { incident } = detail;
    const queryClient = useQueryClient();
    const mayWrite = useCan("CLINICAL_MANAGEMENT.write");
    const maySignOff = useCan("CLINICAL_MANAGEMENT.configure");
    const starting = useMutation(
        clinicalMutations.startReview(queryClient, incident.id),
    );
    const signingOff = useMutation(
        clinicalMutations.signOff(queryClient, incident.id),
    );
    const [busy, setBusy] = React.useState(false);
    if (!mayWrite && !maySignOff) return null;

    const decision = {
        read: () => clinicalApi.incident(incident.id),
        show: (now: IncidentDetail) =>
            showRecord(queryClient, "incidents", incident.id, now),
        recheck: () => askAgain(queryClient, "incidents"),
    };
    const who = (now: IncidentDetail) =>
        decidedBy(now.signedOffByName, now.history);

    const startReview = async () => {
        setBusy(true);
        const result = await decide({
            ...decision,
            takenBy: now => (now.incident.status === "OPEN" ? null : who(now)),
            send: () => starting.mutateAsync(),
        });
        setBusy(false);
        if (result === "saved")
            notify.success(
                "Marked as under review",
                `${incident.reference} is now under review.`,
            );
        else if (result !== "kept") notify.error(result.refused);
    };

    const signOff = async (note: string) => {
        const result = await decide({
            ...decision,
            takenBy: now =>
                now.incident.status === "RESOLVED" ? who(now) : null,
            send: () => signingOff.mutateAsync(note),
        });
        if (result === "saved")
            notify.success(
                "Incident signed off successfully",
                `${incident.reference} is resolved. Your note goes to the carer.`,
            );
        return result;
    };

    return (
        <SectionCard
            title="Review and sign off"
            actions={
                incident.status === "OPEN" && (
                    <Can permission="CLINICAL_MANAGEMENT.write">
                        <Button
                            variant="secondary"
                            loading={busy}
                            disabled={signingOff.isPending}
                            onClick={() => void startReview()}
                        >
                            Mark as Under Review
                        </Button>
                    </Can>
                )
            }
        >
            {maySignOff ? (
                <NoteForm
                    label="Clinical manager review note"
                    placeholder="Record your findings, actions taken and how the incident was resolved…"
                    hint="This note goes to the carer who raised the incident."
                    min={DECISION_NOTE_MIN}
                    requiredMessage="Enter a review note before signing off"
                    submitLabel="Sign Off Incident"
                    onSave={signOff}
                />
            ) : (
                <p className="text-subtle-foreground text-sm">
                    Signing off needs the Configure permission.
                </p>
            )}
        </SectionCard>
    );
}
