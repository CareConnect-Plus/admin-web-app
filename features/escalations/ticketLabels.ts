import type { BadgeTone } from "@/components/ui/badge";
import type {
    EscalatedTicket,
    EscalatedTicketStatus,
    EscalationType,
} from "@/features/escalations/types";
import { formatDuration } from "@/lib/format";

/*
 * Tones follow docs/design.md and match the tenant support tickets (spec
 * 0016): the Figma's blue Open is `neutral`, its orange In progress is `info`.
 */
export const TICKET_STATUS: Record<
    EscalatedTicketStatus,
    { label: string; tone: BadgeTone }
> = {
    OPEN: { label: "Open", tone: "neutral" },
    IN_PROGRESS: { label: "In progress", tone: "info" },
    RESOLVED: { label: "Resolved", tone: "success" },
};

export const ESCALATION_TYPE: Record<EscalationType, string> = {
    CONFIRMED_BUG: "L3: Confirmed bug",
    APPROVED_ENHANCEMENT: "L3: Approved enhancement",
};

type Sla = Pick<EscalatedTicket, "slaStatus" | "slaDueAt">;

/** Whole minutes until the deadline; negative once it has passed. */
export function minutesToSla(
    { slaDueAt }: Pick<EscalatedTicket, "slaDueAt">,
    now: Date = new Date(),
) {
    if (!slaDueAt) return null;
    return Math.round((Date.parse(slaDueAt) - now.getTime()) / 60_000);
}

/** The table's wording: "SLA Breached (-2h 15m)", "At Risk (2h 35m left)". */
export function slaDeadlineLabel(sla: Sla, now?: Date) {
    const minutes = minutesToSla(sla, now);
    const time = minutes === null ? null : formatDuration(Math.abs(minutes));
    switch (sla.slaStatus) {
        case "BREACHED":
            return time ? `SLA Breached (-${time})` : "SLA Breached";
        case "AT_RISK":
            return time ? `At Risk (${time} left)` : "At Risk";
        case "ON_TRACK":
            return time ? `${time} remaining` : "On track";
        case "MET":
            return "SLA Met";
        case "MISSED":
            return "SLA Missed";
        case null:
            return null;
    }
}

/** The detail page's wording: "Breached by 1h 20m", "Due in 2h 35m". */
export function slaStatusLabel(sla: Sla, now?: Date) {
    const minutes = minutesToSla(sla, now);
    const time = minutes === null ? null : formatDuration(Math.abs(minutes));
    switch (sla.slaStatus) {
        case "BREACHED":
            return time ? `Breached by ${time}` : "Breached";
        case "AT_RISK":
        case "ON_TRACK":
            return time ? `Due in ${time}` : "On track";
        case "MET":
            return "Met";
        case "MISSED":
            return "Missed";
        case null:
            return null;
    }
}
