"use client";

import * as React from "react";
import { addYears, parseISO } from "date-fns";

import { DetailGrid } from "@/components/patterns/page";
import { SideSheet } from "@/components/patterns/side-sheet";
import {
    CONSENT_STATUS,
    PATIENT_CARE_STATUS,
} from "@/features/compliance/components/ComplianceBits";
import {
    CONSENT_METHODS,
    CONSENT_SOURCES,
    CONSENT_TYPES,
    RETENTION_YEARS,
    type ConsentEvent,
} from "@/features/compliance/stubs/consent";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import { formatDate, formatDateTime } from "@/lib/format";

/**
 * The NDPR Consent Record drawer (spec 0013): one consent event in full,
 * read only. The log is append only, so there is no action here.
 */
export function ConsentRecordSheet({
    event,
    onOpenChange,
}: {
    /** null closes the drawer. */
    event: ConsentEvent | null;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <SideSheet
            open={event !== null}
            onOpenChange={onOpenChange}
            title="NDPR Consent Record"
            description={
                event
                    ? `Reference: ${event.reference} • Source: ${CONSENT_SOURCES[event.source]}`
                    : undefined
            }
            className="w-[640px]"
        >
            {event && (
                <div className="border-border -mx-6 flex flex-col gap-6 border-t px-6 pt-8">
                    <DetailGrid
                        columns={2}
                        className="gap-y-6"
                        items={[
                            {
                                label: "Consent status",
                                value: (
                                    <StatusBadge
                                        status={event.status}
                                        styles={CONSENT_STATUS}
                                        dot={false}
                                    />
                                ),
                            },
                            {
                                label: "Consent category",
                                value: CONSENT_TYPES[event.type],
                            },
                            {
                                label: "Timestamp",
                                value: formatDateTime(event.recordedAt),
                            },
                            { label: "Patient", value: event.patient.name },
                            { label: "Patient ID", value: event.patient.code },
                            {
                                label: "Patient care status",
                                value: (
                                    <StatusBadge
                                        status={event.patient.careStatus}
                                        styles={PATIENT_CARE_STATUS}
                                        dot={false}
                                    />
                                ),
                            },
                            {
                                label: "Granted/Withdrawn by",
                                value: `${event.actor.name} (${event.actor.relationship})`,
                            },
                            {
                                label: "Method",
                                value: CONSENT_METHODS[event.method],
                            },
                        ]}
                    />

                    <InfoBlock label="Verification & Capture proof">
                        <p className="text-foreground text-sm font-medium">
                            {event.proof}
                        </p>
                    </InfoBlock>

                    <InfoBlock
                        label="NDPR statutory retention policy"
                        className="pt-4"
                    >
                        <p className="text-foreground text-sm font-medium">
                            Retention Expiration: {retentionLabel(event)}
                        </p>
                        <p className="text-muted-foreground mt-2 text-sm">
                            Consent audit logs are retained for{" "}
                            {RETENTION_YEARS} years post-discharge in accordance
                            with Nigerian medical records and NDPR
                            accountability requirements.
                        </p>
                    </InfoBlock>
                </div>
            )}
        </SideSheet>
    );
}

/** ASSUMED (spec 0013): the backend will send the expiry once it exists. */
function retentionLabel(event: ConsentEvent) {
    const { dischargedAt } = event.patient;
    if (!dischargedAt) {
        return `Active Caseload (+${RETENTION_YEARS} Yrs Post-Discharge)`;
    }
    return formatDate(addYears(parseISO(dischargedAt), RETENTION_YEARS));
}

function InfoBlock({
    label,
    className,
    children,
}: {
    label: string;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <div className={className}>
            <h3 className="text-muted-foreground mb-2 text-xs font-medium">
                {label}
            </h3>
            <div className="bg-muted rounded-lg px-4 py-3.5">{children}</div>
        </div>
    );
}
