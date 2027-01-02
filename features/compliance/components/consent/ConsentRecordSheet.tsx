"use client";

import type * as React from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { FileQuestionIcon } from "lucide-react";

import { DetailGrid } from "@/components/patterns/page";
import { SideSheet } from "@/components/patterns/side-sheet";
import {
    AccessDeniedState,
    EmptyState,
    Loaded,
} from "@/components/patterns/states";
import {
    NOT_RECORDED,
    plural,
} from "@/features/clinical/components/ClinicalBits";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { complianceQueries } from "@/features/compliance/api/complianceQueries";
import {
    CONSENT_EVENT,
    CONSENT_STATUS,
    consentMethod,
    consentType,
    PATIENT_CARE_STATUS,
} from "@/features/compliance/complianceLabels";
import { PlainBadge } from "@/features/compliance/components/ComplianceBits";
import type { ConsentRecord } from "@/features/compliance/types";
import { isAccessDenied } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";

/**
 * The NDPR Consent Record drawer (spec 0013): one consent event in full,
 * read only. The log is append only, so there is no action here.
 */
export function ConsentRecordSheet({
    id,
    onClose,
}: {
    /** null closes the drawer. */
    id: string | null;
    onClose: () => void;
}) {
    const query = useQuery({
        ...complianceQueries.consent(id ?? ""),
        enabled: id !== null,
    });
    const refused = isAccessDenied(query.error);

    return (
        <SideSheet
            open={id !== null}
            onOpenChange={open => {
                if (!open) onClose();
            }}
            title="NDPR Consent Record"
            description={
                query.data && !refused
                    ? `Reference: ${query.data.event.reference}`
                    : undefined
            }
            className="w-[640px]"
        >
            {id !== null && (
                <div className="border-border -mx-6 flex flex-col gap-6 border-t px-6 pt-8">
                    <RecordState query={query} />
                </div>
            )}
        </SideSheet>
    );
}

/** The record, or why it is not here. Losing access takes it off the screen. */
function RecordState({ query }: { query: UseQueryResult<ConsentRecord> }) {
    const status = query.error?.status;
    if (isAccessDenied(query.error)) return <AccessDeniedState />;
    // ASSUMED: an id that is not a UUID answers 400. An unknown one is 404.
    if (status === 404 || status === 400)
        return (
            <div role="status">
                <EmptyState
                    icon={FileQuestionIcon}
                    title="This consent record could not be found."
                />
            </div>
        );
    return (
        <>
            <RefreshNotice queries={[query]} />
            <Loaded query={query} label="this consent record">
                {record => <RecordDetails record={record} />}
            </Loaded>
        </>
    );
}

function RecordDetails({ record }: { record: ConsentRecord }) {
    const { event, retentionYearsAfterDischarge } = record;
    const by = event.by || NOT_RECORDED;
    return (
        <>
            <DetailGrid
                columns={2}
                className="gap-y-6"
                items={[
                    {
                        label: "Event",
                        value: (
                            <PlainBadge
                                styles={CONSENT_EVENT}
                                value={event.event}
                            />
                        ),
                    },
                    {
                        label: "Consent status now",
                        value: (
                            <PlainBadge
                                styles={CONSENT_STATUS}
                                value={event.status}
                            />
                        ),
                    },
                    { label: "Consent category", value: consentType(event) },
                    { label: "Timestamp", value: formatDateTime(event.at) },
                    {
                        label: "Patient",
                        value: event.patientName || NOT_RECORDED,
                    },
                    {
                        label: "Patient ID",
                        value: event.patientCode || NOT_RECORDED,
                    },
                    {
                        label: "Patient care status",
                        value: (
                            <PlainBadge
                                styles={PATIENT_CARE_STATUS}
                                value={record.careStatus}
                            />
                        ),
                    },
                    {
                        label: "Granted/Withdrawn by",
                        value: event.relationship
                            ? `${by} (${event.relationship})`
                            : by,
                    },
                    { label: "Method", value: consentMethod(event.method) },
                    { label: "Version", value: record.version || NOT_RECORDED },
                    { label: "Reason", value: record.reason || NOT_RECORDED },
                    {
                        label: "Processed by",
                        value: record.processedBy || NOT_RECORDED,
                    },
                ]}
            />

            <InfoBlock label="NDPR statutory retention policy">
                <p className="text-foreground text-sm font-medium">
                    {`Kept for ${plural(retentionYearsAfterDischarge, "year", "years")} after discharge`}
                </p>
                <p className="text-muted-foreground mt-2 text-sm">
                    Consent records are kept after discharge to meet medical
                    record and NDPR rules.
                </p>
            </InfoBlock>
        </>
    );
}

function InfoBlock({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="pt-4">
            <h3 className="text-muted-foreground mb-2 text-xs font-medium">
                {label}
            </h3>
            <div className="bg-muted rounded-lg px-4 py-3.5">{children}</div>
        </div>
    );
}
