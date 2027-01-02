import type { Domain, Input, Schema } from "@/lib/api/types";

/*
 * The organisation's support ticket types (spec 0016), from the
 * `/tenant/support` wire schemas. The platform team's escalated tickets live in
 * `features/escalations/`.
 */

export type SupportTicket = Domain<
    Schema<"SupportTicketRow">,
    Exclude<
        keyof Schema<"SupportTicketRow">,
        "id" | "reference" | "status" | "createdAt"
    >
>;

export type TicketStatus = SupportTicket["status"];

/** L1 self service never reaches the API: a ticket starts at L2. */
export const ESCALATION_LEVEL_KEYS = ["L2", "L3"] as const;
export type EscalationLevel = (typeof ESCALATION_LEVEL_KEYS)[number];

/** One audit log entry. */
export type TicketActivity = Domain<Schema<"Activity">, "note" | "actorName">;

export type SupportTicketDetail = Domain<
    Schema<"SupportTicketDetail">,
    | "description"
    | "conversationId"
    | "resolution"
    | "startedAt"
    | "escalatedAt"
    | "escalationReason"
    | "escalationSummary",
    { ticket: SupportTicket; history: TicketActivity[] }
>;

/** The figures above the queue. */
export type SupportSummary = Domain<Schema<"SupportSummary">>;

export type AssignAgentInput = Input<Schema<"SupportAssignInput">>;
export type EscalateInput = Input<Schema<"EscalateInput">>;
export type EscalationReason = EscalateInput["reason"];
