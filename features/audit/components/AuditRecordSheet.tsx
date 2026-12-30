"use client";

import * as React from "react";

import { SideSheet } from "@/components/patterns/side-sheet";
import { Badge } from "@/components/ui/badge";
import { entityTypeLabel } from "@/features/audit/components/auditText";
import type { AuditChange, AuditRecord } from "@/features/audit/types";
import { Dash } from "@/features/reports/components/ReportBits";
import { formatDateTime, formatDateTimeUtc } from "@/lib/format";

/**
 * One audit record in full (spec 0020, Figma node 4604:119950). A snapshot,
 * so there is nothing here to edit or delete.
 */
export function AuditRecordSheet({
    record,
    onClose,
}: {
    /** null closes the drawer. */
    record: AuditRecord | null;
    onClose: () => void;
}) {
    // Keeps the last record on screen while the drawer slides out.
    const [shown, setShown] = React.useState(record);
    if (record && record !== shown) setShown(record);

    return (
        <SideSheet
            open={record !== null}
            onOpenChange={open => {
                if (!open) onClose();
            }}
            title={shown?.event.reference ?? "Audit record"}
            description={
                <span className="block text-base leading-[normal]">
                    Immutable Record — Read-only audit snapshot (cannot be
                    edited or deleted)
                </span>
            }
        >
            {shown && <RecordBody record={shown} />}
        </SideSheet>
    );
}

function RecordBody({ record }: { record: AuditRecord }) {
    const { event, sessionId, userAgent, changes } = record;
    const session = [sessionId, userAgent].filter(Boolean).join(" · ");

    return (
        <div className="flex flex-col gap-5">
            <dl className="border-border bg-muted grid gap-x-6 gap-y-5 rounded-md border p-6 sm:grid-cols-2">
                <Fact
                    label="Timestamp (UTC)"
                    value={formatDateTimeUtc(event.at)}
                />
                <Fact
                    label="Timestamp (WAT)"
                    value={formatDateTime(event.at)}
                />
                <Fact
                    label="Actor"
                    value={event.actorName}
                    detail={event.actorRole}
                />
                <Fact
                    label="Affected entity"
                    value={event.entityName ?? event.entityId}
                    detail={event.entity && entityTypeLabel(event.entity)}
                />
                <Fact label="IP address" value={event.ipAddress} />
                <Fact label="Session ID / User Agent" value={session} />
            </dl>

            <h3 className="text-foreground text-lg leading-[normal] font-semibold">
                Before / After State Comparison
            </h3>
            {changes.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    This event changed no fields.
                </p>
            ) : (
                changes.map((change, index) => (
                    <ChangeCard key={index} change={change} />
                ))
            )}
        </div>
    );
}

function ChangeCard({ change }: { change: AuditChange }) {
    return (
        <section className="border-border bg-muted rounded-md border">
            <div className="border-border flex items-center gap-2.5 border-b px-5 pt-5 pb-2.5">
                <h4 className="text-foreground min-w-0 flex-1 text-base leading-[normal] font-semibold break-words">
                    {change.field ?? "Unnamed field"}
                </h4>
                {change.changed ? (
                    <Badge tone="warning" dot className="font-semibold">
                        Changed
                    </Badge>
                ) : (
                    <Badge tone="neutral" dot className="font-semibold">
                        Unchanged
                    </Badge>
                )}
            </div>
            <dl className="grid gap-x-6 gap-y-5 px-5 pt-2.5 pb-5 sm:grid-cols-2">
                <Fact label="Before" value={change.before} />
                <Fact label="After" value={change.after} />
            </dl>
        </section>
    );
}

/** A 14px label over a 16px value, with an optional muted third line. */
function Fact({
    label,
    value,
    detail,
}: {
    label: string;
    value: string | null;
    detail?: string | null;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5 leading-[normal]">
            <dt className="text-muted-foreground text-sm leading-[normal]">
                {label}
            </dt>
            <dd className="text-foreground text-base leading-[normal] font-medium break-words">
                {value || <Dash label="Not recorded" />}
            </dd>
            {detail && (
                <dd className="text-muted-foreground text-sm leading-[normal]">
                    {detail}
                </dd>
            )}
        </div>
    );
}
