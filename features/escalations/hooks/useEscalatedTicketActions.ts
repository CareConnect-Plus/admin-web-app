"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { escalationsApi } from "@/features/escalations/api/escalationsApi";
import {
    askAgain,
    escalationsMutations,
    showEscalatedTicket,
} from "@/features/escalations/api/escalationsQueries";
import type { Engineer, EscalatedTicket } from "@/features/escalations/types";
import { useTicketSaves } from "@/features/support/hooks/useTicketSaves";
import { notify } from "@/lib/notify";

/**
 * Everything the platform team can do to an escalated ticket (spec 0027). Each
 * tells the admin how it went, except a refusal a form shows itself.
 */
export function useEscalatedTicketActions({ id, reference }: EscalatedTicket) {
    const queryClient = useQueryClient();
    const starting = useMutation(escalationsMutations.start(queryClient, id));
    const assigning = useMutation(escalationsMutations.assign(queryClient, id));
    const resolving = useMutation(
        escalationsMutations.resolve(queryClient, id),
    );
    const saves = useTicketSaves({
        read: () => escalationsApi.ticket(id),
        show: now => showEscalatedTicket(queryClient, id, now),
        recheck: () => askAgain(queryClient),
        isResolved: now => now.ticket.status === "RESOLVED",
        holderOf: now => now.ticket.engineerId,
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

    /** `from` is who held the ticket when the form opened. */
    const assign = async (
        engineer: Engineer,
        note: string | null,
        from: string | null,
        onReload: () => void,
    ) => {
        const result = await saves.assign(
            from,
            () =>
                assigning.mutateAsync({
                    engineerId: engineer.id,
                    ...(note ? { note } : {}),
                }),
            onReload,
        );
        if (result === "saved")
            notify.success(
                from ? "Ticket reassigned" : "Ticket assigned",
                `${reference} is now with ${engineer.name}.`,
            );
        return result;
    };

    const resolve = async (note: string) => {
        const result = await saves.act(() => resolving.mutateAsync(note));
        if (result === "saved")
            notify.success(
                "Ticket resolved",
                `${reference} has been resolved.`,
            );
        return result;
    };

    return { start, assign, resolve, clashDialog: saves.clashDialog };
}
