"use client";

import * as React from "react";
import { notFound } from "next/navigation";
import {
    ArrowUpRightIcon,
    CircleCheckIcon,
    CirclePlayIcon,
    UserPlusIcon,
} from "lucide-react";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import {
    LabelledBlock,
    NoteBlock,
    nowIso,
    wait,
} from "@/features/clinical/components/ClinicalBits";
import {
    AuditList,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import {
    AgentCell,
    LevelChip,
    TICKET_BREADCRUMB,
    TICKET_STATUS,
    requesterLabel,
    slaLabel,
} from "@/features/support/components/SupportBits";
import {
    AssignTicketDialog,
    EscalateTicketDialog,
    ResolveTicketDialog,
} from "@/features/support/components/detail/TicketDialogs";
import type { AssignTicketInput } from "@/features/support/hooks/useAssignTicketController";
import type { EscalateTicketInput } from "@/features/support/hooks/useEscalateTicketController";
import { useTicketNoteController } from "@/features/support/hooks/useTicketNoteController";
import {
    CURRENT_AGENT,
    ESCALATION_REASONS,
    ISSUE_TYPES,
    SUPPORT_AGENTS_STUB,
    findTicket,
    type SupportTicket,
    type TicketAuditEntry,
} from "@/features/support/stubs/tickets";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";

/** ASSUMED: the message limit (spec 0016). */
const MESSAGE_MAX = 2000;

type TicketDialog = "assign" | "escalate" | "resolve" | null;

/**
 * One support ticket (spec 0016): its details, audit log and the message
 * box, with the actions its status allows. UI only.
 */
export function TicketDetailScreen({ ticketRef }: { ticketRef: string }) {
    const initial = findTicket(ticketRef); // STUB: becomes the ticket query
    if (!initial) notFound();
    return <TicketDetail initial={initial} />;
}

function TicketDetail({ initial }: { initial: SupportTicket }) {
    // STUB: the server's record after each action, kept locally.
    const [ticket, setTicket] = React.useState(initial);
    const [dialog, setDialog] = React.useState<TicketDialog>(null);
    const [starting, setStarting] = React.useState(false);
    const resolved = ticket.status === "RESOLVED";

    /** Applies a change and puts its entry at the top of the audit log. */
    const update = (
        title: string,
        change: (current: SupportTicket) => Partial<SupportTicket>,
    ) => {
        const entry: TicketAuditEntry = {
            title,
            actor: CURRENT_AGENT.name,
            at: nowIso(),
        };
        setTicket(current => ({
            ...current,
            ...change(current),
            audit: [entry, ...current.audit],
        }));
    };

    /** An Open ticket goes to In progress, claimed by you if nobody holds it. */
    const startWork = (current: SupportTicket): Partial<SupportTicket> =>
        current.status === "OPEN"
            ? {
                  status: "IN_PROGRESS",
                  agent: current.agent ?? CURRENT_AGENT,
              }
            : {};

    const startProgress = async () => {
        setStarting(true);
        try {
            await wait(400); // STUB: becomes the start progress mutation
            update(`Progress started by ${CURRENT_AGENT.name}`, startWork);
            notify.success(
                "Ticket in progress",
                `${ticket.ref} is now in progress.`,
            );
        } finally {
            setStarting(false);
        }
    };

    const assign = async ({ agentId }: AssignTicketInput) => {
        await wait(500); // STUB: becomes the assign mutation (with the note)
        const agent = SUPPORT_AGENTS_STUB.find(a => a.id === agentId);
        if (!agent) return;
        const verb = ticket.agent ? "Reassigned" : "Assigned";
        update(`${verb} to ${agent.name}`, () => ({ agent }));
        notify.success(
            `Ticket ${verb.toLowerCase()}`,
            `${ticket.ref} is now with ${agent.name}.`,
        );
    };

    const escalate = async ({ reason }: EscalateTicketInput) => {
        await wait(500); // STUB: becomes the escalate mutation (with the summary)
        update(
            `Escalated to L3 Platform (${ESCALATION_REASONS[reason]})`,
            () => ({
                status: "ESCALATED",
                level: "L3",
                sla: { state: "PAUSED" },
            }),
        );
        notify.success(
            "Ticket escalated to L3",
            `${ticket.ref} has been forwarded to the platform team.`,
        );
    };

    const resolve = async (note: string) => {
        await wait(500); // STUB: becomes the resolve mutation
        const at = nowIso();
        update(`Resolved by ${CURRENT_AGENT.name}`, current => ({
            status: "RESOLVED",
            // A paused L3 ticket closes on the platform fix (spec 0016).
            sla:
                current.sla.state === "PAUSED"
                    ? { state: "FIX_READY" }
                    : current.sla,
            resolution: { note, by: CURRENT_AGENT.name, at },
        }));
        notify.success("Ticket resolved", `${ticket.ref} has been resolved.`);
    };

    const sendMessage = async () => {
        await wait(400); // STUB: becomes the message mutation
        update("Message sent to requester", startWork);
        notify.success(
            "Message sent",
            `${ticket.raisedBy.name} will see your reply in the app.`,
        );
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={ticket.ref}
                titleAddon={
                    <StatusBadge
                        status={ticket.status}
                        styles={TICKET_STATUS}
                    />
                }
                description={ticket.subject}
                breadcrumb={TICKET_BREADCRUMB}
                actions={
                    resolved ? null : (
                        <Can permission="SUPPORT.write">
                            <TicketActions
                                ticket={ticket}
                                starting={starting}
                                onStartProgress={startProgress}
                                onOpen={setDialog}
                            />
                        </Can>
                    )
                }
            />

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Ticket details">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Raised by",
                                    value: requesterLabel(ticket),
                                },
                                {
                                    label: "Issue type",
                                    value: ISSUE_TYPES[ticket.issueType],
                                },
                                {
                                    label: "Escalation level",
                                    value: <LevelChip level={ticket.level} />,
                                },
                                {
                                    label: "SLA status",
                                    value: slaLabel(ticket.sla),
                                },
                                {
                                    label: "SLA deadline",
                                    value: (
                                        <time dateTime={ticket.slaDeadline}>
                                            {formatDateTime(ticket.slaDeadline)}
                                        </time>
                                    ),
                                },
                                {
                                    label: "Assigned agent",
                                    value: (
                                        <AgentCell ticket={ticket} size="xs" />
                                    ),
                                },
                            ]}
                        />
                        <LabelledBlock label="Issue description">
                            <NoteBlock className="min-h-0 px-4 py-4">
                                {ticket.description}
                            </NoteBlock>
                        </LabelledBlock>
                    </SectionCard>

                    {ticket.resolution ? (
                        <SectionCard title="Resolution">
                            <LabelledBlock label="Resolution note">
                                <NoteBlock>{ticket.resolution.note}</NoteBlock>
                            </LabelledBlock>
                            <DetailGrid
                                columns={2}
                                items={[
                                    {
                                        label: "Resolved by",
                                        value: ticket.resolution.by,
                                    },
                                    {
                                        label: "Resolved at",
                                        value: formatDateTime(
                                            ticket.resolution.at,
                                        ),
                                    },
                                ]}
                            />
                        </SectionCard>
                    ) : (
                        <Can permission="SUPPORT.write">
                            <MessageCard onSend={sendMessage} />
                        </Can>
                    )}
                </div>

                <SectionCard title="Audit Log">
                    <AuditList
                        items={ticket.audit.map(entry => ({
                            title: entry.title,
                            at: `${entry.actor} • ${formatDateTime(entry.at)}`,
                        }))}
                    />
                </SectionCard>
            </div>

            {!resolved && (
                <Can permission="SUPPORT.write">
                    <AssignTicketDialog
                        open={dialog === "assign"}
                        onOpenChange={open => setDialog(open ? "assign" : null)}
                        currentAgent={ticket.agent}
                        onSave={assign}
                    />
                    <EscalateTicketDialog
                        open={dialog === "escalate"}
                        onOpenChange={open =>
                            setDialog(open ? "escalate" : null)
                        }
                        onSave={escalate}
                    />
                    <ResolveTicketDialog
                        open={dialog === "resolve"}
                        onOpenChange={open =>
                            setDialog(open ? "resolve" : null)
                        }
                        ticket={ticket}
                        onSave={resolve}
                    />
                </Can>
            )}
        </div>
    );
}

/**
 * Open: Escalate to L3, Assign Agent, Start Progress. In progress and
 * Escalated: Escalate to L3, Reassign Agent, Resolve Ticket. Escalate stays
 * visible on an L3 ticket, blocked with its reason (spec 0016).
 */
function TicketActions({
    ticket,
    starting,
    onStartProgress,
    onOpen,
}: {
    ticket: SupportTicket;
    starting: boolean;
    onStartProgress: () => void;
    onOpen: (dialog: Exclude<TicketDialog, null>) => void;
}) {
    const open = ticket.status === "OPEN";
    const escalateButton = (
        <Button
            variant="secondary"
            size="lg"
            onClick={() => onOpen("escalate")}
        >
            <ArrowUpRightIcon data-icon="inline-start" aria-hidden="true" />
            Escalate to L3
        </Button>
    );

    return (
        <>
            {ticket.level === "L3" ? (
                <DisabledReason reason="Already escalated to L3">
                    {escalateButton}
                </DisabledReason>
            ) : (
                escalateButton
            )}
            <Button
                variant="secondary"
                size="lg"
                onClick={() => onOpen("assign")}
            >
                <UserPlusIcon data-icon="inline-start" aria-hidden="true" />
                {ticket.agent ? "Reassign Agent" : "Assign Agent"}
            </Button>
            {open ? (
                <Button size="lg" loading={starting} onClick={onStartProgress}>
                    <CirclePlayIcon
                        data-icon="inline-start"
                        aria-hidden="true"
                    />
                    Start Progress
                </Button>
            ) : (
                <Button size="lg" onClick={() => onOpen("resolve")}>
                    <CircleCheckIcon
                        data-icon="inline-start"
                        aria-hidden="true"
                    />
                    Resolve Ticket
                </Button>
            )}
        </>
    );
}

/** Message requester: a reply that reaches the requester in the app. */
function MessageCard({ onSend }: { onSend: () => Promise<void> }) {
    const { formik, isLoading } = useTicketNoteController({
        max: MESSAGE_MAX,
        requiredMessage: "Enter a message",
        onSave: () => onSend(),
    });

    return (
        <SectionCard title="Message requester">
            <Form formik={formik} className="flex flex-col gap-5">
                <TextareaField
                    label="Message"
                    placeholder="Write a message to the requester…"
                    required
                    maxLength={MESSAGE_MAX}
                    field={formik.getFieldProps("note")}
                    meta={formik.getFieldMeta("note")}
                />
                <div className="flex justify-end">
                    <SubmitButton formik={formik} loading={isLoading} size="lg">
                        Send Message
                    </SubmitButton>
                </div>
            </Form>
        </SectionCard>
    );
}
