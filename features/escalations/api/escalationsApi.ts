import type {
    AssignEngineerInput,
    EscalatedTicket,
    EscalatedTicketDetail,
    EscalatedTicketStatus,
    EscalationSummary,
} from "@/features/escalations/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The platform team's L3 tickets (spec 0027), on the platform portal only.
 * Reading needs `SUPPORT_ESCALATION.read` and every action needs
 * `SUPPORT_ESCALATION.write`.
 */
const TICKETS = "/api/v1/admin/sys/support/tickets";

const ticketUrl = (id: string, action = "") =>
    `${TICKETS}/${encodeURIComponent(id)}${action}`;

export type EscalatedListParams = {
    status?: EscalatedTicketStatus;
    engineerId?: string;
    search?: string;
    /** 0 based, as the API counts. */
    page: number;
    size: number;
};

/** Every action answers with the ticket as it is now. */
async function act(id: string, action: string, body: object = {}) {
    const { data } = await apiClient.post<EscalatedTicketDetail>(
        ticketUrl(id, action),
        body,
    );
    return data;
}

export const escalationsApi = {
    async tickets(
        params: EscalatedListParams,
        signal?: AbortSignal,
    ): Promise<Page<EscalatedTicket>> {
        const { data } = await apiClient.get<Page<EscalatedTicket>>(TICKETS, {
            params,
            signal,
        });
        return data;
    },

    async summary(signal?: AbortSignal): Promise<EscalationSummary> {
        const { data } = await apiClient.get<EscalationSummary>(
            `${TICKETS}/summary`,
            { signal },
        );
        return data;
    },

    async ticket(
        id: string,
        signal?: AbortSignal,
    ): Promise<EscalatedTicketDetail> {
        const { data } = await apiClient.get<EscalatedTicketDetail>(
            ticketUrl(id),
            { signal },
        );
        return data;
    },

    start: (id: string) => act(id, "/start"),

    /** The engineer is an active platform admin. */
    assign: (id: string, input: AssignEngineerInput) =>
        act(id, "/assign", input),

    /**
     * Resolves the organisation's ticket too, and sends the note to the person
     * who asked.
     */
    resolve: (id: string, note: string) => act(id, "/resolve", { note }),
};
