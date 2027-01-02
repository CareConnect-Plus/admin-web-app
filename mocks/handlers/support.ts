import { http, HttpResponse } from "msw/http";

import { ESCALATION_TYPE } from "@/features/escalations/ticketLabels";
import type {
    AssignEngineerInput,
    EscalatedTicket,
    EscalationSummary,
} from "@/features/escalations/types";
import { ESCALATION_REASONS } from "@/features/support/ticketLabels";
import type {
    AssignAgentInput,
    EscalateInput,
    SupportSummary,
    SupportTicket,
} from "@/features/support/types";
import { apiUrl } from "@/lib/api/url";
import type { Page } from "@/lib/api/types";
import { mockCaller, requirePermission, type Caller } from "@/mocks/caller";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { MOCK_AGENTS, ticketEvent } from "@/mocks/fixtures/support";
import { chatPage } from "@/mocks/handlers/messages";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";
import {
    fits,
    found,
    invalid,
    notFound,
    pageOf,
    tenantGroup,
} from "@/mocks/tenantGroup";

/*
 * The mock `support` group: the organisation's tickets (spec 0016) and the
 * platform team's L3 queue (spec 0027), backed by the mock store. Every line
 * here fakes a backend rule (`STUB:`). The API docs name no error codes for
 * these endpoints, so every code and message is ASSUMED:.
 */

const now = () => new Date().toISOString();
const support = () => getMockStore().support;
/** The signed in admin, as whoever takes a ticket. */
const taker = ({ email, fullName }: Caller) => ({
    id: stubAdminUser(email).id,
    name: fullName,
});
const resolvedAlready = () =>
    apiError(409, "ALREADY_RESOLVED", "This ticket is already resolved."); // ASSUMED: error code
const movedOn = (message: string) => apiError(409, "INVALID_STATUS", message); // ASSUMED: error code
const count = <Row>(rows: readonly Row[], test: (row: Row) => boolean) =>
    rows.filter(test).length;
/** ASSUMED: a deadline already passed when it is resolved was missed. */
const closedSla = (dueAt: string | null) =>
    dueAt && dueAt < now() ? ("MISSED" as const) : ("MET" as const);

// --- The organisation's queue ---

const on = tenantGroup("/api/v1/admin/tenant/support/tickets", "SUPPORT");
const findTicket = (id: string) =>
    support().tickets.find(({ ticket }) => ticket.id === id);

const tenantHandlers = [
    on("get", "", ({ query }): Page<SupportTicket> =>
        pageOf(
            query,
            support()
                .tickets.map(({ ticket }) => ticket)
                .filter(
                    row =>
                        fits(query, "status", row.status) &&
                        fits(query, "level", row.level) &&
                        fits(query, "agentId", row.agentId) &&
                        found(
                            query,
                            row.reference,
                            row.subject,
                            row.raisedByName,
                        ),
                ),
        ),
    ),
    // Before `/:id`, which would also match it.
    on("get", "/summary", (): SupportSummary => {
        const rows = support().tickets.map(({ ticket }) => ticket);
        const active = rows.filter(
            ({ level, status }) =>
                level === "L2" &&
                (status === "OPEN" || status === "IN_PROGRESS"),
        );
        return {
            openL2: active.length,
            unassignedL2: count(active, row => row.agentId === null),
            slaBreached: count(rows, row => row.slaStatus === "BREACHED"),
            slaAtRisk: count(rows, row => row.slaStatus === "AT_RISK"),
            escalatedL3: count(rows, row => row.status === "ESCALATED"),
            resolvedByPlatform: count(
                rows,
                row => row.level === "L3" && row.status === "RESOLVED",
            ),
            resolved: count(rows, row => row.status === "RESOLVED"),
        };
    }),
    on("get", "/:id", ({ id }) => findTicket(id) ?? notFound()),
    on("post", "/:id/start", ({ id, caller }) => {
        const detail = findTicket(id);
        if (!detail) return notFound();
        const { ticket } = detail;
        if (ticket.status !== "OPEN")
            return movedOn("Only an open ticket can be started.");
        if (!ticket.agentId) {
            const me = taker(caller);
            ticket.agentId = me.id;
            ticket.agentName = me.name;
        }
        ticket.status = "IN_PROGRESS";
        detail.startedAt = now();
        detail.history.unshift(
            ticketEvent("Progress started", caller.fullName),
        );
        return detail;
    }),
    on("post", "/:id/assign", async ({ request, id, caller }) => {
        const detail = findTicket(id);
        if (!detail) return notFound();
        if (detail.ticket.status === "RESOLVED") return resolvedAlready();
        const { agentId, note } = await readJson<AssignAgentInput>(request);
        const agent = MOCK_AGENTS.find(option => option.id === agentId);
        if (!agent) return invalid("Choose an active admin.");
        detail.ticket.agentId = agent.id;
        detail.ticket.agentName = agent.name;
        detail.history.unshift(
            ticketEvent(
                `Assigned to ${agent.name}`,
                caller.fullName,
                0,
                note ?? null,
            ),
        );
        return detail;
    }),
    on("post", "/:id/escalate", async ({ request, id, caller }) => {
        const detail = findTicket(id);
        if (!detail) return notFound();
        const { ticket } = detail;
        if (ticket.status === "RESOLVED") return resolvedAlready();
        if (ticket.level === "L3")
            return movedOn("This ticket is already with the platform team.");
        const { reason, summary } = await readJson<EscalateInput>(request);
        if (!reason || !(reason in ESCALATION_REASONS) || !summary?.trim())
            return invalid("Enter a reason and a summary.");
        Object.assign(ticket, {
            status: "ESCALATED",
            level: "L3",
            slaStatus: "PAUSED",
        } satisfies Partial<SupportTicket>);
        detail.escalatedAt = now();
        detail.escalationReason = reason;
        detail.escalationSummary = summary;
        detail.history.unshift(
            ticketEvent(
                `Escalated to L3 Platform (${ESCALATION_REASONS[reason]})`,
                caller.fullName,
            ),
        );
        return detail;
    }),
    on("post", "/:id/resolve", async ({ request, id, caller }) => {
        const detail = findTicket(id);
        if (!detail) return notFound();
        const { ticket } = detail;
        if (ticket.status === "RESOLVED") return resolvedAlready();
        const { body } = await readJson<{ body: string }>(request);
        if (!body?.trim()) return invalid("Enter a resolution note.");
        ticket.status = "RESOLVED";
        ticket.slaStatus = closedSla(ticket.slaDueAt);
        ticket.resolvedAt = now();
        detail.resolution = body;
        detail.history.unshift(ticketEvent("Ticket resolved", caller.fullName));
        return detail;
    }),
    on("post", "/:id/message", async ({ request, query, id, caller }) => {
        const detail = findTicket(id);
        if (!detail) return notFound();
        const { ticket } = detail;
        if (ticket.status === "RESOLVED") return resolvedAlready();
        const { body } = await readJson<{ body: string }>(request);
        if (!body?.trim()) return invalid("Enter a message.");
        // ASSUMED: a reply starts an open ticket (spec 0016 AC-9).
        if (ticket.status === "OPEN") {
            const me = taker(caller);
            ticket.status = "IN_PROGRESS";
            ticket.agentId ??= me.id;
            ticket.agentName ??= me.name;
            detail.startedAt = now();
        }
        detail.history.unshift(
            ticketEvent("Message sent to requester", caller.fullName),
        );
        const { chats } = getMockStore();
        detail.conversationId ??= crypto.randomUUID();
        const chat = (chats[detail.conversationId] ??= []);
        chat.unshift({
            id: crypto.randomUUID(),
            senderId: taker(caller).id,
            senderName: caller.fullName,
            type: "TEXT",
            body,
            attachmentName: null,
            sentAt: now(),
        });
        return chatPage(chat, query, caller);
    }),
];

// --- The platform team's queue ---

type PlatformCall = {
    request: Request;
    query: URLSearchParams;
    id: string;
    caller: Caller;
};

/** One endpoint, for a platform admin who may read or work on L3 tickets. */
const onPlatform = (
    method: "get" | "post",
    path: string,
    answer: (
        call: PlatformCall,
    ) => Response | object | Promise<Response | object>,
) =>
    http[method](
        apiUrl(`/api/v1/admin/sys/support/tickets${path}`),
        async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, "PLATFORM");
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                method === "get"
                    ? "SUPPORT_ESCALATION.read"
                    : "SUPPORT_ESCALATION.write",
            );
            if (denied) return denied;
            const body = await answer({
                request,
                query: new URL(request.url).searchParams,
                id: String(params.id),
                caller: auth.caller,
            });
            return body instanceof Response ? body : HttpResponse.json(body);
        },
    );

const findEscalated = (id: string) =>
    support().escalated.find(({ ticket }) => ticket.id === id);

const platformHandlers = [
    onPlatform("get", "", ({ query }): Page<EscalatedTicket> =>
        pageOf(
            query,
            support()
                .escalated.map(({ ticket }) => ticket)
                .filter(
                    row =>
                        fits(query, "status", row.status) &&
                        fits(query, "engineerId", row.engineerId) &&
                        found(
                            query,
                            row.reference,
                            row.subject,
                            row.tenantName,
                            row.escalationType &&
                                ESCALATION_TYPE[row.escalationType],
                        ),
                ),
        ),
    ),
    onPlatform("get", "/summary", (): EscalationSummary => {
        const rows = support().escalated.map(({ ticket }) => ticket);
        return {
            unresolved: count(rows, row => row.status !== "RESOLVED"),
            slaBreached: count(rows, row => row.slaStatus === "BREACHED"),
            atRisk: count(rows, row => row.slaStatus === "AT_RISK"),
            resolved: count(rows, row => row.status === "RESOLVED"),
        };
    }),
    onPlatform("get", "/:id", ({ id }) => findEscalated(id) ?? notFound()),
    onPlatform("post", "/:id/start", ({ id, caller }) => {
        const detail = findEscalated(id);
        if (!detail) return notFound();
        const { ticket } = detail;
        if (ticket.status !== "OPEN")
            return movedOn("Only an open ticket can be started.");
        // ASSUMED: as for an organisation, starting takes a ticket nobody has.
        if (!ticket.engineerId) {
            const me = taker(caller);
            ticket.engineerId = me.id;
            ticket.engineerName = me.name;
        }
        ticket.status = "IN_PROGRESS";
        detail.startedAt = now();
        detail.history.unshift(
            ticketEvent("Progress started", caller.fullName),
        );
        return detail;
    }),
    onPlatform("post", "/:id/assign", async ({ request, id, caller }) => {
        const detail = findEscalated(id);
        if (!detail) return notFound();
        if (detail.ticket.status === "RESOLVED") return resolvedAlready();
        const { engineerId, note } =
            await readJson<AssignEngineerInput>(request);
        const me = taker(caller);
        const engineer = [
            me,
            ...getMockStore()
                .admins.filter(({ admin }) => admin.status === "ACTIVE")
                .map(({ admin }) => ({
                    id: admin.id,
                    name: admin.fullName ?? "",
                })),
        ].find(option => option.id === engineerId);
        if (!engineer) return invalid("Choose an active platform admin.");
        detail.ticket.engineerId = engineer.id;
        detail.ticket.engineerName = engineer.name;
        detail.history.unshift(
            ticketEvent(
                `Assigned to ${engineer.name}`,
                caller.fullName,
                0,
                note ?? null,
            ),
        );
        return detail;
    }),
    onPlatform("post", "/:id/resolve", async ({ request, id, caller }) => {
        const detail = findEscalated(id);
        if (!detail) return notFound();
        const { ticket } = detail;
        if (ticket.status === "RESOLVED") return resolvedAlready();
        const { note } = await readJson<{ note: string }>(request);
        if (!note?.trim()) return invalid("Enter a resolution note.");
        ticket.status = "RESOLVED";
        ticket.slaStatus = closedSla(ticket.slaDueAt);
        detail.resolvedAt = now();
        detail.resolution = note;
        detail.history.unshift(ticketEvent("Ticket resolved", caller.fullName));
        return detail;
    }),
];

export const supportHandlers = [...tenantHandlers, ...platformHandlers];
