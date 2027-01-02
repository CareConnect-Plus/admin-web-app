import type {
    AssignAgentInput,
    EscalateInput,
    EscalationLevel,
    SupportSummary,
    SupportTicket,
    SupportTicketDetail,
    TicketStatus,
} from "@/features/support/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The organisation's support tickets (spec 0016), on the tenant portal only.
 * Reading needs `SUPPORT.read` and every action needs `SUPPORT.write`.
 */
const TICKETS = "/api/v1/admin/tenant/support/tickets";

const ticketUrl = (id: string, action = "") =>
    `${TICKETS}/${encodeURIComponent(id)}${action}`;

export type TicketListParams = {
    status?: TicketStatus;
    level?: EscalationLevel;
    search?: string;
    agentId?: string;
    /** 0 based, as the API counts. */
    page: number;
    size: number;
};

/** Every action but a message answers with the ticket as it is now. */
async function act(id: string, action: string, body: object = {}) {
    const { data } = await apiClient.post<SupportTicketDetail>(
        ticketUrl(id, action),
        body,
    );
    return data;
}

export const supportApi = {
    async tickets(
        params: TicketListParams,
        signal?: AbortSignal,
    ): Promise<Page<SupportTicket>> {
        const { data } = await apiClient.get<Page<SupportTicket>>(TICKETS, {
            params,
            signal,
        });
        return data;
    },

    async summary(signal?: AbortSignal): Promise<SupportSummary> {
        const { data } = await apiClient.get<SupportSummary>(
            `${TICKETS}/summary`,
            { signal },
        );
        return data;
    },

    async ticket(
        id: string,
        signal?: AbortSignal,
    ): Promise<SupportTicketDetail> {
        const { data } = await apiClient.get<SupportTicketDetail>(
            ticketUrl(id),
            { signal },
        );
        return data;
    },

    /** Takes the ticket when nobody has it. */
    start: (id: string) => act(id, "/start"),

    /** The agent is an active admin of the organisation. */
    assign: (id: string, input: AssignAgentInput) => act(id, "/assign", input),

    /** Pauses the organisation's clock and puts the ticket in the L3 queue. */
    escalate: (id: string, input: EscalateInput) => act(id, "/escalate", input),

    /** The note is sent to the person who opened the ticket. */
    resolve: (id: string, note: string) => act(id, "/resolve", { body: note }),

    /** Replies in the ticket's own chat in the app. Answers with that chat. */
    async message(id: string, text: string): Promise<void> {
        await apiClient.post(ticketUrl(id, "/message"), { body: text });
    },
};
