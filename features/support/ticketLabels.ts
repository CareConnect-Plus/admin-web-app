import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import { slaStatusLabel } from "@/features/escalations/ticketLabels";
import type { ChatMessage } from "@/features/communication/types";
import type {
    EscalationLevel,
    EscalationReason,
    SupportTicket,
    TicketStatus,
} from "@/features/support/types";
import { humanizeEnum } from "@/lib/format";

/*
 * Status words and tones (spec 0016). Tones follow docs/design.md, not the
 * Figma colours: in progress is info, and an escalated ticket waits on another
 * team, so warning.
 */
export const TICKET_STATUS: Record<TicketStatus, StatusStyle> = {
    OPEN: { label: "Open", tone: "neutral" },
    IN_PROGRESS: { label: "In progress", tone: "info" },
    ESCALATED: { label: "Escalated", tone: "warning" },
    RESOLVED: { label: "Resolved", tone: "success" },
};

export const ESCALATION_LEVELS: Record<EscalationLevel, string> = {
    L2: "L2: Operations",
    L3: "L3: Platform",
};

export const ESCALATION_REASONS: Record<EscalationReason, string> = {
    CONFIRMED_BUG: "Confirmed bug",
    APPROVED_ENHANCEMENT: "Approved enhancement",
};

/** "Breached by 1h 20m", "Due in 28m", "Paused (Awaiting L3)". */
export const ticketSlaLabel = (
    { slaStatus, slaDueAt }: Pick<SupportTicket, "slaStatus" | "slaDueAt">,
    now?: Date,
) =>
    slaStatus === "PAUSED"
        ? "Paused (Awaiting L3)"
        : slaStatusLabel({ slaStatus, slaDueAt }, now);

/**
 * The contract types the issue type, the requester's role and the escalation
 * reason as plain text. ASSUMED: a code in capitals ("ROLE_CARER") gets
 * readable words, and anything else is already written for people.
 */
export const plainWords = (value: string | null) =>
    value && /^[A-Z0-9_]+$/.test(value)
        ? humanizeEnum(value.replace(/^ROLE_/, ""))
        : value;

/**
 * Whose side a message is on. Without a sender, only `mine` tells. ASSUMED:
 * `mine` means the signed in admin, not the whole organisation (spec 0016).
 */
export const isFromRequester = (
    { senderId, mine }: Pick<ChatMessage, "senderId" | "mine">,
    requesterId: string | null,
) => (senderId ? senderId === requesterId : !mine);

/** "Daniel Obi (Carer)", or null when the API names nobody. */
export const requesterLabel = ({
    raisedByName,
    raisedByRole,
}: Pick<SupportTicket, "raisedByName" | "raisedByRole">) => {
    const role = plainWords(raisedByRole);
    return raisedByName && role
        ? `${raisedByName} (${role})`
        : raisedByName || role;
};
