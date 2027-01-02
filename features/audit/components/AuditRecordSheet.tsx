"use client";

import type { UseQueryResult } from "@tanstack/react-query";

import { SideSheet } from "@/components/patterns/side-sheet";
import { EmptyState, QueryErrorState } from "@/components/patterns/states";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { entityTypeLabel } from "@/features/audit/components/auditText";
import { FileSolidIcon } from "@/features/audit/icons";
import type { AuditChange, AuditRecord } from "@/features/audit/types";
import { Dash } from "@/features/reports/components/ReportBits";
import { ApiClientError } from "@/lib/api/errors";
import { formatDateTime, formatDateTimeUtc } from "@/lib/format";

/**
 * One audit record in full (spec 0020, Figma node 4604:119950). A snapshot,
 * so there is nothing here to edit or delete.
 */
export function AuditRecordSheet({
    open,
    exists,
    query,
    onClose,
}: {
    open: boolean;
    /** False when the link's id is not one the API could know. */
    exists: boolean;
    /** Keeps the record while the drawer slides out. */
    query: UseQueryResult<AuditRecord>;
    onClose: () => void;
}) {
    return (
        <SideSheet
            open={open}
            onOpenChange={next => {
                if (!next) onClose();
            }}
            title={query.data?.event.reference ?? "Audit record"}
            description={
                <span className="block text-base leading-[normal]">
                    Immutable Record — Read-only audit snapshot (cannot be
                    edited or deleted)
                </span>
            }
        >
            {query.data ? (
                <RecordBody record={query.data} />
            ) : !exists || isMissing(query.error) ? (
                <EmptyState
                    icon={FileSolidIcon}
                    title="This audit record could not be found"
                />
            ) : query.isError ? (
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title="We could not load this audit record"
                />
            ) : (
                <div aria-busy="true" className="flex flex-col gap-5">
                    <span role="status" className="sr-only">
                        Loading audit record
                    </span>
                    <Skeleton className="h-64 w-full" />
                    <Skeleton className="h-32 w-full" />
                </div>
            )}
        </SideSheet>
    );
}

/** ASSUMED: an id the API cannot read answers 400, an unknown one 404. */
const isMissing = (error: unknown) =>
    error instanceof ApiClientError &&
    (error.status === 400 || error.status === 404);

function RecordBody({ record }: { record: AuditRecord }) {
    const { event, sessionId, userAgent, note, changes } = record;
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
                    detail={[
                        event.entity && entityTypeLabel(event.entity),
                        event.entityName && event.entityId,
                    ]
                        .filter(Boolean)
                        .join(" · ")}
                />
                <Fact label="IP address" value={event.ipAddress} />
                <Fact label="Session ID / User Agent" value={session} />
                {note && <Fact label="Note" value={note} />}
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
