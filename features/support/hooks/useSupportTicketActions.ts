"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { supportApi } from "@/features/support/api/supportApi";
import {
    askAgain,
    showTicket,
    supportMutations,
} from "@/features/support/api/supportQueries";
import type { AssignTicketInput } from "@/features/support/hooks/useAssignTicketController";
import { useTicketSaves } from "@/features/support/hooks/useTicketSaves";
import type {
    EscalateInput,
    SupportTicketDetail,
} from "@/features/support/types";
import { notify } from "@/lib/notify";

/**
 * Everything an admin can do to one of the organisation's tickets (spec 0016).
 * Each tells the admin how it went, except a refusal a form shows itself.
 */
export function useSupportTicketActions({
    ticket: { id, reference },
    conversationId,
}: SupportTicketDetail) {
    const queryClient = useQueryClient();
    const starting = useMutation(supportMutations.start(queryClient, id));
    const assigning = useMutation(supportMutations.assign(queryClient, id));
    const escalating = useMutation(supportMutations.escalate(queryClient, id));
    const resolving = useMutation(supportMutations.resolve(queryClient, id));
    const messaging = useMutation(
        supportMutations.message(queryClient, id, conversationId),
    );
    const saves = useTicketSaves({
        read: () => supportApi.ticket(id),
        show: now => showTicket(queryClient, id, now),
        recheck: () => askAgain(queryClient, conversationId),
        isResolved: now => now.ticket.status === "RESOLVED",
        holderOf: now => now.ticket.agentId,
    });

    const start = async () => {
        const result = await saves.act(() => starting.mutateAsync(), {
            isTooLate: now => now.ticket.status !== "OPEN",
        });
        if (result === "saved")
            notify.success(
                "Ticket in progress",
                `${reference} is now in progress.`,
            );
        else if (result !== "kept") notify.error(result.refused);
        return result;
    };

    const assign = async (
        { agentId, note }: AssignTicketInput,
        agentName: string,
        from: string | null,
        onReload: () => void,
    ) => {
        const result = await saves.assign(
            from,
            () => assigning.mutateAsync({ agentId, ...(note ? { note } : {}) }),
            onReload,
        );
        if (result === "saved")
            notify.success(
                from ? "Ticket reassigned" : "Ticket assigned",
                `${reference} is now with ${agentName}.`,
            );
        return result;
    };

    const escalate = async (input: EscalateInput, onTooLate: () => void) => {
        const result = await saves.act(() => escalating.mutateAsync(input), {
            isTooLate: now =>
                now.ticket.status === "RESOLVED" || now.ticket.level === "L3",
            onTooLate,
        });
        if (result === "saved")
            notify.success(
                "Ticket escalated to L3",
                `${reference} has been forwarded to the platform team.`,
            );
        return result;
    };

    /** `warned`: the form said that the platform team may still be working. */
    const resolve = async (note: string, warned: boolean) => {
        const result = await saves.act(() => resolving.mutateAsync(note), {
            mustWarn: now => now.ticket.level === "L3" && !warned,
        });
        if (result === "saved")
            notify.success(
                "Ticket resolved",
                `${reference} has been resolved.`,
            );
        return result;
    };

    const message = async (text: string) => {
        const result = await saves.act(() => messaging.mutateAsync(text));
        if (result === "saved")
            notify.success(
                "Message sent",
                "The requester will see your reply in the app.",
            );
        return result;
    };

    return {
        start,
        assign,
        escalate,
        resolve,
        message,
        clashDialog: saves.clashDialog,
    };
}
