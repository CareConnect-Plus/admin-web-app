import type { Domain, Input, Schema } from "@/lib/api/types";

/*
 * Escalated (L3) ticket domain types, from the `/sys/support` wire schemas
 * (spec 0027). Not the tenant portal's tickets, which live in
 * `features/support/`.
 */

/** A ticket an organisation escalated to the platform team. */
export type EscalatedTicket = Domain<
    Schema<"PlatformSupportTicketRow">,
    | "tenantSlug"
    | "tenantName"
    | "subject"
    | "escalationType"
    | "engineerId"
    | "engineerName"
    | "slaDueAt"
    | "slaStatus"
    | "escalatedAt"
>;

export type EscalatedTicketStatus = EscalatedTicket["status"];
export type EscalationType = NonNullable<EscalatedTicket["escalationType"]>;

/** One audit log entry. */
export type TicketActivity = Domain<Schema<"Activity">, "note" | "actorName">;

export type EscalatedTicketDetail = Domain<
    Schema<"PlatformSupportTicketDetail">,
    | "description"
    | "summary"
    | "escalatedByName"
    | "startedAt"
    | "resolvedAt"
    | "resolution",
    {
        ticket: EscalatedTicket;
        /** Newest first. */
        history: TicketActivity[];
    }
>;

/** The figures above the queue. */
export type EscalationSummary = Domain<Schema<"PlatformSupportCards">>;

export type AssignEngineerInput = Input<Schema<"PlatformSupportAssignInput">>;

/** An active platform admin a ticket can be assigned to. */
export type Engineer = { id: string; name: string };
