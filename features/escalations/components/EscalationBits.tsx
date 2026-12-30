import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
    ESCALATION_TYPE,
    TICKET_STATUS,
} from "@/features/escalations/ticketLabels";
import type {
    EscalatedTicketStatus,
    EscalationType,
} from "@/features/escalations/types";
import { cn } from "@/lib/utils";

export function TicketStatusBadge({
    status,
}: {
    status: EscalatedTicketStatus;
}) {
    const { label, tone } = TICKET_STATUS[status];
    return (
        <Badge tone={tone} dot className="font-semibold">
            {label}
        </Badge>
    );
}

/** A category, not a status: the Figma's borderless pill, with its tints. */
export function EscalationTypeChip({ type }: { type: EscalationType }) {
    return (
        <span
            className={cn(
                "inline-flex h-5 w-fit shrink-0 items-center rounded-full px-2 text-xs font-semibold whitespace-nowrap",
                type === "CONFIRMED_BUG"
                    ? "bg-danger-tint text-danger"
                    : "bg-info-tint text-info",
            )}
        >
            {ESCALATION_TYPE[type]}
        </span>
    );
}

/** Initials and a name, or "Unassigned". The contract has no photo. */
export function EngineerName({
    name,
    size = "md",
}: {
    name: string | null;
    size?: "xs" | "md";
}) {
    if (!name) return "Unassigned";
    return (
        <span
            className={cn(
                "flex items-center",
                size === "xs" ? "gap-2" : "gap-3",
            )}
        >
            <Avatar
                name={name}
                size={size}
                decorative
                className={size === "xs" ? "text-[0.625rem]" : "text-base"}
            />
            <span className="min-w-0">{name}</span>
        </span>
    );
}
