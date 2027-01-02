"use client";

import { BookOpenIcon } from "lucide-react";

import type { BreadcrumbItem } from "@/components/patterns/page";
import { Avatar } from "@/components/ui/avatar";
import { NOT_RECORDED } from "@/features/clinical/components/ClinicalBits";
import {
    ESCALATION_LEVELS,
    ticketSlaLabel,
} from "@/features/support/ticketLabels";
import type { EscalationLevel, SupportTicket } from "@/features/support/types";
import { useNow } from "@/hooks/useNow";
import { cn } from "@/lib/utils";

/** Categories, not statuses: they copy the Figma tints (spec 0016). */
const LEVEL_CHIP_CLASS: Record<EscalationLevel, string> = {
    L2: "bg-brand-tint text-primary",
    L3: "bg-success-tint text-success",
};

/** An escalation level as the Figma draws it: a borderless tinted pill. */
export function LevelChip({ level }: { level: EscalationLevel | null }) {
    if (!level) return NOT_RECORDED;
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

/** Where the ticket stands against its deadline, a breach in danger text. */
export function SlaText({
    ticket,
}: {
    ticket: Pick<SupportTicket, "slaStatus" | "slaDueAt">;
}) {
    const now = useNow();
    return (
        <span className={cn(ticket.slaStatus === "BREACHED" && "text-danger")}>
            {ticketSlaLabel(ticket, new Date(now)) ?? NOT_RECORDED}
        </span>
    );
}

/** The agent's initials and name, or "Unassigned". The API has no photo. */
export function AgentCell({
    name,
    size = "md",
}: {
    name: string | null;
    size?: "xs" | "md";
}) {
    if (!name) return <span>Unassigned</span>;
    return (
        <span
            className={cn(
                "flex items-center whitespace-nowrap",
                size === "xs" ? "gap-2" : "gap-3",
            )}
        >
            <Avatar name={name} src={null} size={size} decorative />
            {name}
        </span>
    );
}

/** "Support > Support tickets > Ticket detail". */
export const TICKET_BREADCRUMB: BreadcrumbItem[] = [
    { label: "Support", href: "/support", icon: BookOpenIcon },
    { label: "Support tickets", href: "/support" },
    { label: "Ticket detail" },
];
