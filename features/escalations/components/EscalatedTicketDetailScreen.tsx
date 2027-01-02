"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { ClashDialog } from "@/components/patterns/dialogs";
import { PageHeader, type BreadcrumbItem } from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import { missing } from "@/features/billing/components/rateColumns";
import { eventTitle } from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { escalationsQueries } from "@/features/escalations/api/escalationsQueries";
import {
    AssignTicketDialog,
    ResolveTicketDialog,
} from "@/features/escalations/components/EscalatedTicketDialogs";
import {
    EngineerName,
    EscalationTypeChip,
    SlaStatus,
    TicketStatusBadge,
} from "@/features/escalations/components/EscalationBits";
import {
    AssignIcon,
    BookOpenIcon,
    PlayIcon,
    ResolveIcon,
} from "@/features/escalations/icons";
import { useEscalatedTicketActions } from "@/features/escalations/hooks/useEscalatedTicketActions";
import type {
    EscalatedTicketDetail,
    TicketActivity,
} from "@/features/escalations/types";
import { Can } from "@/features/permissions/components/Can";
import { formatDateTime } from "@/lib/format";
import { newestFirst, type SaveResult } from "@/lib/saving";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Support", href: "/escalations", icon: BookOpenIcon },
    { label: "Support tickets", href: "/escalations" },
    { label: "Ticket detail" },
];

/**
 * One escalated ticket (spec 0027, Figma nodes 4604:121583 open, 4604:121668
 * in progress and 4604:121755 resolved): its details, audit log and the
 * actions its status allows.
 */
export function EscalatedTicketDetailScreen({
    ticketId,
}: {
    ticketId: string;
}) {
    const query = useQuery(escalationsQueries.ticket(ticketId));
    return (
        <RecordPage query={query} label="this ticket">
            {detail => <TicketDetail detail={detail} />}
        </RecordPage>
    );
}

function TicketDetail({ detail }: { detail: EscalatedTicketDetail }) {
    const { ticket } = detail;
    const actions = useEscalatedTicketActions(ticket);
    const [dialog, setDialog] = React.useState<"assign" | "resolve" | null>(
        null,
    );
    const [starting, setStarting] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const start = async () => {
        setStarting(true);
        const result = await actions.start();
        setStarting(false);
        // Resolve Ticket takes this button's place, so keep focus on the page.
        if (result === "saved") titleRef.current?.focus();
    };
    const close = () => setDialog(null);
    const closeWhenSaved = async (saving: Promise<SaveResult>) => {
        const result = await saving;
        if (result === "saved") close();
        return result;
    };
    /** A dialog also closes once someone else has resolved the ticket. */
    const dialogProps = (name: "assign" | "resolve") => ({
        open: dialog === name && ticket.status !== "RESOLVED",
        onOpenChange: (open: boolean) => setDialog(open ? name : null),
        ticket,
    });

    return (
        <div className="flex flex-col gap-8">
            {/* This Figma frame draws a 28px bold title, 7px above its text. */}
            <PageHeader
                titleRef={titleRef}
                className="[&_h1]:text-[1.75rem] [&_h1]:leading-[normal] [&_h1]:font-bold [&>div]:items-center [&>div>div:first-child]:gap-1.75 [&>div>div:first-child>div]:gap-2.5 [&>div>div:last-child]:shrink"
                breadcrumb={BREADCRUMB}
                title={ticket.reference}
                titleAddon={<TicketStatusBadge status={ticket.status} />}
                description={
                    ticket.subject && (
                        <span className="block text-base leading-[normal]">
                            {ticket.subject}
                        </span>
                    )
                }
                actions={
                    ticket.status !== "RESOLVED" && (
                        <Can permission="SUPPORT_ESCALATION.write">
                            <div className="flex flex-wrap items-center gap-4">
                                <Button
                                    variant="secondary"
                                    size="lg"
                                    className="gap-2 px-3 font-semibold"
                                    onClick={() => setDialog("assign")}
                                >
                                    <AssignIcon
                                        data-icon="inline-start"
                                        className="text-muted-foreground size-5"
                                    />
                                    {ticket.engineerId
                                        ? "Reassign Agent"
                                        : "Assign Agent"}
                                </Button>
                                {ticket.status === "OPEN" ? (
                                    <Button
                                        key="start"
                                        size="lg"
                                        className="gap-2 px-4 text-base font-semibold"
                                        loading={starting}
                                        onClick={() => void start()}
                                    >
                                        <PlayIcon
                                            data-icon="inline-start"
                                            className="size-6"
                                        />
                                        Start Progress
                                    </Button>
                                ) : (
                                    <Button
                                        key="resolve"
                                        size="lg"
                                        className="gap-2 px-4 text-base font-semibold"
                                        onClick={() => setDialog("resolve")}
                                    >
                                        <ResolveIcon
                                            data-icon="inline-start"
                                            className="size-6"
                                        />
                                        Resolve Ticket
                                    </Button>
                                )}
                            </div>
                        </Can>
                    )
                }
            />

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex min-w-0 flex-col gap-6">
                    <TicketDetails detail={detail} />
                    {detail.resolution && <Resolution detail={detail} />}
                </div>
                <DetailCard title="Audit Log" className="gap-4.25">
                    <AuditLog entries={detail.history} />
                </DetailCard>
            </div>

            <Can permission="SUPPORT_ESCALATION.write">
                <AssignTicketDialog
                    returnFocusTo={titleRef}
                    {...dialogProps("assign")}
                    onSave={(engineer, note, from) =>
                        closeWhenSaved(
                            actions.assign(engineer, note, from, close),
                        )
                    }
                >
                    <ClashDialog {...actions.clashDialog} />
                </AssignTicketDialog>
                <ResolveTicketDialog
                    returnFocusTo={titleRef}
                    {...dialogProps("resolve")}
                    onSave={note => closeWhenSaved(actions.resolve(note))}
                />
            </Can>
        </div>
    );
}

function TicketDetails({ detail }: { detail: EscalatedTicketDetail }) {
    const { ticket } = detail;
    const tenant =
        ticket.tenantName && ticket.tenantSlug
            ? `${ticket.tenantName} (${ticket.tenantSlug})`
            : (ticket.tenantName ?? ticket.tenantSlug);

    return (
        <DetailCard title="Ticket details">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
                <Field label="Originating tenant">{tenant}</Field>
                <Field label="Escalated by">{detail.escalatedByName}</Field>
                <Field label="Escalated at">
                    {dateTimeText(ticket.escalatedAt)}
                </Field>
                <Field label="Escalation level">
                    {ticket.escalationType && (
                        <EscalationTypeChip type={ticket.escalationType} />
                    )}
                </Field>
                <Field label="SLA status">
                    <SlaStatus ticket={ticket} />
                </Field>
                <Field label="SLA deadline">
                    {dateTimeText(ticket.slaDueAt)}
                </Field>
                <Field label="Assigned agent" wide>
                    <EngineerName name={ticket.engineerName} size="xs" />
                </Field>
                <Field label="Escalation Summary" wide>
                    {detail.summary && <Note>{detail.summary}</Note>}
                </Field>
            </dl>
        </DetailCard>
    );
}

/** Not drawn in the Figma: where the note from Resolve Ticket ends up. */
function Resolution({ detail }: { detail: EscalatedTicketDetail }) {
    return (
        <DetailCard title="Resolution">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
                <Field label="Resolved at">
                    {dateTimeText(detail.resolvedAt)}
                </Field>
                <Field label="Resolution note" wide>
                    <Note>{detail.resolution}</Note>
                </Field>
            </dl>
        </DetailCard>
    );
}

/** Newest first. A note left with an assignment shows under its entry. */
function AuditLog({ entries }: { entries: readonly TicketActivity[] }) {
    return (
        <ol className="flex flex-col gap-5">
            {newestFirst(entries).map(entry => (
                <li key={entry.id} className="flex flex-col gap-1">
                    <span className="text-foreground text-base leading-5.25 font-medium">
                        {eventTitle(entry.event)}
                    </span>
                    {entry.note && (
                        <span className="text-foreground text-sm leading-4.5 break-words">
                            {entry.note}
                        </span>
                    )}
                    <span className="text-muted-foreground text-sm leading-4.5">
                        {[entry.actorName, formatDateTime(entry.at)]
                            .filter(Boolean)
                            .join(" • ")}
                    </span>
                </li>
            ))}
        </ol>
    );
}

const dateTimeText = (value: string | null) =>
    value && <time dateTime={value}>{formatDateTime(value)}</time>;

/** A label over its value, at this Figma's 14px and 16px. */
function Field({
    label,
    wide = false,
    children,
}: {
    label: string;
    wide?: boolean;
    children: React.ReactNode;
}) {
    return (
        <div
            className={`flex min-w-0 flex-col gap-2 ${wide ? "col-span-2" : ""}`}
        >
            <dt className="text-muted-foreground text-sm leading-4.5">
                {label}
            </dt>
            <dd className="text-foreground text-base leading-5.25 font-medium break-words">
                {children || missing}
            </dd>
        </div>
    );
}

function Note({ children }: { children: React.ReactNode }) {
    return (
        <span className="bg-muted block rounded-sm p-4 font-normal whitespace-pre-line">
            {children}
        </span>
    );
}

/** A Figma detail card: 8px corners, no shadow, 24px padding with its border. */
function DetailCard({
    title,
    className = "gap-5",
    children,
}: {
    title: string;
    className?: string;
    children: React.ReactNode;
}) {
    const titleId = React.useId();
    return (
        <section
            aria-labelledby={titleId}
            className={`border-border bg-card flex min-w-0 flex-col rounded-md border p-5.75 ${className}`}
        >
            <h2
                id={titleId}
                className="text-foreground text-lg leading-[normal] font-bold"
            >
                {title}
            </h2>
            {children}
        </section>
    );
}
