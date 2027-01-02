"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
    ArrowUpRightIcon,
    CircleCheckIcon,
    CirclePlayIcon,
    UserPlusIcon,
} from "lucide-react";

import { ClashDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import {
    HistoryCard,
    LabelledBlock,
    NOT_RECORDED,
    NoteBlock,
    StateBadge,
    when,
} from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { Can } from "@/features/permissions/components/Can";
import { supportQueries } from "@/features/support/api/supportQueries";
import {
    AgentCell,
    LevelChip,
    SlaText,
    TICKET_BREADCRUMB,
} from "@/features/support/components/SupportBits";
import { ConversationCard } from "@/features/support/components/detail/ConversationCard";
import {
    AssignTicketDialog,
    EscalateTicketDialog,
    ResolveTicketDialog,
} from "@/features/support/components/detail/TicketDialogs";
import { useSupportTicketActions } from "@/features/support/hooks/useSupportTicketActions";
import {
    ESCALATION_REASONS,
    plainWords,
    requesterLabel,
    TICKET_STATUS,
} from "@/features/support/ticketLabels";
import type {
    EscalationReason,
    SupportTicket,
    SupportTicketDetail,
} from "@/features/support/types";
import type { SaveResult } from "@/lib/saving";

type TicketDialog = "assign" | "escalate" | "resolve" | null;

/**
 * One support ticket (spec 0016): its details, audit log and conversation, with
 * the actions its status allows.
 */
export function TicketDetailScreen({ id }: { id: string }) {
    const query = useQuery(supportQueries.ticket(id));
    return (
        <RecordPage query={query} label="this ticket">
            {detail => <TicketDetail detail={detail} />}
        </RecordPage>
    );
}

/** The platform team's reasons by name, and any other as the API wrote it. */
const reasonLabel = (reason: string | null) =>
    reason && reason in ESCALATION_REASONS
        ? ESCALATION_REASONS[reason as EscalationReason]
        : plainWords(reason);

function TicketDetail({ detail }: { detail: SupportTicketDetail }) {
    const { ticket } = detail;
    const actions = useSupportTicketActions(detail);
    const [dialog, setDialog] = React.useState<TicketDialog>(null);
    const [starting, setStarting] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);
    const resolved = ticket.status === "RESOLVED";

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
    /** A dialog also closes once the ticket is resolved. */
    const dialogProps = (name: TicketDialog) => ({
        open: dialog === name && !resolved,
        onOpenChange: (open: boolean) => setDialog(open ? name : null),
    });

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                titleRef={titleRef}
                title={ticket.reference}
                titleAddon={
                    <StateBadge styles={TICKET_STATUS} value={ticket.status} />
                }
                description={ticket.subject ?? undefined}
                breadcrumb={TICKET_BREADCRUMB}
                actions={
                    resolved ? null : (
                        <Can permission="SUPPORT.write">
                            <TicketActions
                                ticket={ticket}
                                starting={starting}
                                onStartProgress={() => void start()}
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
                                    value:
                                        requesterLabel(ticket) || NOT_RECORDED,
                                },
                                {
                                    label: "Issue type",
                                    value:
                                        plainWords(ticket.issueType) ||
                                        NOT_RECORDED,
                                },
                                {
                                    label: "Escalation level",
                                    value: <LevelChip level={ticket.level} />,
                                },
                                {
                                    label: "SLA status",
                                    value: <SlaText ticket={ticket} />,
                                },
                                {
                                    label: "SLA deadline",
                                    value: when(ticket.slaDueAt),
                                },
                                {
                                    label: "Assigned agent",
                                    value: (
                                        <AgentCell
                                            name={ticket.agentName}
                                            size="xs"
                                        />
                                    ),
                                },
                            ]}
                        />
                        <LabelledBlock label="Issue description">
                            <NoteBlock className="min-h-0 px-4 py-4">
                                {detail.description || NOT_RECORDED}
                            </NoteBlock>
                        </LabelledBlock>
                    </SectionCard>

                    {detail.escalatedAt && (
                        <SectionCard title="Escalation">
                            <DetailGrid
                                columns={2}
                                items={[
                                    {
                                        label: "Reason for escalation",
                                        value:
                                            reasonLabel(
                                                detail.escalationReason,
                                            ) || NOT_RECORDED,
                                    },
                                    {
                                        label: "Escalated at",
                                        value: when(detail.escalatedAt),
                                    },
                                ]}
                            />
                            <LabelledBlock label="Summary for platform team">
                                <NoteBlock>
                                    {detail.escalationSummary || NOT_RECORDED}
                                </NoteBlock>
                            </LabelledBlock>
                        </SectionCard>
                    )}

                    {resolved && (
                        <SectionCard title="Resolution">
                            <LabelledBlock label="Resolution note">
                                <NoteBlock>
                                    {detail.resolution || NOT_RECORDED}
                                </NoteBlock>
                            </LabelledBlock>
                            <DetailGrid
                                columns={2}
                                items={[
                                    {
                                        label: "Resolved at",
                                        value: when(ticket.resolvedAt),
                                    },
                                ]}
                            />
                        </SectionCard>
                    )}

                    <ConversationCard
                        detail={detail}
                        onSend={actions.message}
                    />
                </div>

                <HistoryCard title="Audit Log" history={detail.history} />
            </div>

            <Can permission="SUPPORT.write">
                <AssignTicketDialog
                    returnFocusTo={titleRef}
                    {...dialogProps("assign")}
                    holder={ticket}
                    onSave={(input, agentName, from) =>
                        closeWhenSaved(
                            actions.assign(input, agentName, from, close),
                        )
                    }
                >
                    <ClashDialog {...actions.clashDialog} />
                </AssignTicketDialog>
                <EscalateTicketDialog
                    returnFocusTo={titleRef}
                    {...dialogProps("escalate")}
                    onSave={input =>
                        closeWhenSaved(actions.escalate(input, close))
                    }
                />
                <ResolveTicketDialog
                    returnFocusTo={titleRef}
                    {...dialogProps("resolve")}
                    ticket={ticket}
                    onSave={(note, warned) =>
                        closeWhenSaved(actions.resolve(note, warned))
                    }
                />
            </Can>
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
                {ticket.agentId ? "Reassign Agent" : "Assign Agent"}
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
