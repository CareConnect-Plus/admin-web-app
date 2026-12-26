import { BookOpenIcon } from "lucide-react";

import type { BreadcrumbItem } from "@/components/patterns/page";
import { Avatar } from "@/components/ui/avatar";
import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import {
    ESCALATION_LEVELS,
    type EscalationLevel,
    type SupportAgent,
    type SupportTicket,
    type TicketSla,
    type TicketStatus,
} from "@/features/support/stubs/tickets";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";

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

/** Categories, not statuses: they copy the Figma tints (spec 0016). */
const LEVEL_CHIP_CLASS: Record<EscalationLevel, string> = {
    L1: "bg-info-tint text-info",
    L2: "bg-brand-tint text-primary",
    L3: "bg-success-tint text-success",
};

/** An escalation level as the Figma draws it: a borderless tinted pill. */
export function LevelChip({ level }: { level: EscalationLevel }) {
    return (
        <span
            className={cn(
                "inline-flex h-5.5 w-fit shrink-0 items-center rounded-full px-2 text-xs font-semibold whitespace-nowrap",
                LEVEL_CHIP_CLASS[level],
            )}
        >
            {ESCALATION_LEVELS[level]}
        </span>
    );
}

/** "Breached by 1h 20m", "Due in 28m", "Paused (Awaiting L3)". */
export function slaLabel(sla: TicketSla) {
    switch (sla.state) {
        case "BREACHED":
            return `Breached by ${formatDuration(sla.minutes)}`;
        case "DUE":
            return `Due in ${formatDuration(sla.minutes)}`;
        case "MET":
            return `Met (${formatDuration(sla.minutes)})`;
        case "PAUSED":
            return "Paused (Awaiting L3)";
        case "FIX_READY":
            return "Fix ready, close ticket";
        case "DEFLECTED":
            return "Deflected at L1";
    }
}

/** The SLA as the table shows it: a breach in danger text. */
export function SlaText({ sla }: { sla: TicketSla }) {
    return (
        <span className={cn(sla.state === "BREACHED" && "text-danger")}>
            {slaLabel(sla)}
        </span>
    );
}

/** "Unassigned", "L1 self service", or the agent's avatar and name. */
export function AgentCell({
    ticket,
    size = "md",
}: {
    ticket: Pick<SupportTicket, "agent" | "level">;
    size?: "xs" | "md";
}) {
    if (ticket.agent) return <AgentName agent={ticket.agent} size={size} />;
    return (
        <span>{ticket.level === "L1" ? "L1 self service" : "Unassigned"}</span>
    );
}

export function AgentName({
    agent,
    size = "md",
}: {
    agent: SupportAgent;
    size?: "xs" | "md";
}) {
    return (
        <span
            className={cn(
                "flex items-center whitespace-nowrap",
                size === "xs" ? "gap-2" : "gap-3",
            )}
        >
            <Avatar name={agent.name} src={null} size={size} decorative />
            {agent.name}
        </span>
    );
}

/** "Daniel Obi (Carer)" */
export const requesterLabel = (ticket: SupportTicket) =>
    `${ticket.raisedBy.name} (${ticket.raisedBy.role})`;

/** "Support > Support tickets > Ticket detail". */
export const TICKET_BREADCRUMB: BreadcrumbItem[] = [
    { label: "Support", href: "/support", icon: BookOpenIcon },
    { label: "Support tickets", href: "/support" },
    { label: "Ticket detail" },
];
