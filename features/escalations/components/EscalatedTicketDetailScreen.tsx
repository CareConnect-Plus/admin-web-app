"use client";

import * as React from "react";
import { notFound } from "next/navigation";

import { PageHeader, type BreadcrumbItem } from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { missing } from "@/features/billing/components/rateColumns";
import {
    AssignTicketDialog,
    ResolveTicketDialog,
} from "@/features/escalations/components/EscalatedTicketDialogs";
import {
    EngineerName,
    EscalationTypeChip,
    TicketStatusBadge,
} from "@/features/escalations/components/EscalationBits";
import {
    AssignIcon,
    BookOpenIcon,
    PlayIcon,
    ResolveIcon,
} from "@/features/escalations/icons";
import {
    assignTicketStub,
    ENGINEERS_STUB,
    resolveTicketStub,
    startTicketStub,
    useEscalatedTicketsStub,
} from "@/features/escalations/stubs/escalatedTickets";
import { slaStatusLabel } from "@/features/escalations/ticketLabels";
import type {
    Engineer,
    EscalatedTicketDetail,
    TicketActivity,
} from "@/features/escalations/types";
import { Can } from "@/features/permissions/components/Can";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { useAppSelector } from "@/redux/hook";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Support", href: "/escalations", icon: BookOpenIcon },
    { label: "Support tickets", href: "/escalations" },
    { label: "Ticket detail" },
];

/**
 * One escalated ticket (spec 0027, Figma nodes 4604:121583 open, 4604:121668
 * in progress and 4604:121755 resolved): its details, audit log and the
 * actions its status allows. UI only.
 */
export function EscalatedTicketDetailScreen({
    ticketId,
}: {
    ticketId: string;
}) {
    const detail = useEscalatedTicketsStub().find(
        d => d.ticket.id === ticketId,
    ); // STUB: becomes the L3 ticket detail query
    if (!detail) notFound();
    return <TicketDetail detail={detail} />;
}

function TicketDetail({ detail }: { detail: EscalatedTicketDetail }) {
    const { ticket } = detail;
    const user = useAppSelector(selectUser);
    const me: Engineer = {
        id: user?.id ?? "",
        name: user?.fullName ?? "Platform admin",
    };
    const [dialog, setDialog] = React.useState<"assign" | "resolve" | null>(
        null,
    );
    const [starting, setStarting] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const start = async () => {
        setStarting(true);
        await startTicketStub(ticket.id, me); // STUB: becomes the start progress mutation
        setStarting(false);
        // Resolve Ticket takes this button's place, so keep focus on the page.
        titleRef.current?.focus();
        notify.success(
            "Ticket in progress",
            `${ticket.reference} is now in progress.`,
        );
    };

    const assign = async (engineer: Engineer, note: string | null) => {
        await assignTicketStub(ticket.id, me, engineer, note); // STUB: becomes the assign mutation
        notify.success(
            ticket.engineerId ? "Ticket reassigned" : "Ticket assigned",
            `${ticket.reference} is now with ${engineer.name}.`,
        );
    };

    const resolve = async (note: string) => {
        await resolveTicketStub(ticket.id, me, note); // STUB: becomes the resolve mutation
        notify.success(
            "Ticket resolved",
            `${ticket.reference} has been resolved.`,
        );
    };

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
                                        onClick={start}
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
                    open={dialog === "assign"}
                    onOpenChange={open => setDialog(open ? "assign" : null)}
                    ticket={ticket}
                    engineers={ENGINEERS_STUB} // STUB: becomes the active platform admins
                    onSave={assign}
                    returnFocusTo={titleRef}
                />
                <ResolveTicketDialog
                    open={dialog === "resolve"}
                    onOpenChange={open => setDialog(open ? "resolve" : null)}
                    ticket={ticket}
                    onSave={resolve}
                    returnFocusTo={titleRef}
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
                <Field label="SLA status">{slaStatusLabel(ticket)}</Field>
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
            {entries.map(entry => (
                <li key={entry.id} className="flex flex-col gap-1">
                    <span className="text-foreground text-base leading-5.25 font-medium">
                        {entry.event}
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
