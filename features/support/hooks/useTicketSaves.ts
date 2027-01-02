"use client";

import { useClash } from "@/hooks/useClash";
import { toApiClientError } from "@/lib/api/errors";
import { checkClash, decide, sendOnce, type SaveResult } from "@/lib/saving";

/**
 * How both portals save a ticket (specs 0016 and 0027): read it again first,
 * never replace a colleague's change in silence, and never send twice after a
 * lost answer. Render `ClashDialog` with `clashDialog`.
 */
export function useTicketSaves<Detail>({
    read,
    show,
    recheck,
    isResolved,
    holderOf,
}: {
    read: () => Promise<Detail>;
    /** Puts a newer ticket on the page. */
    show: (now: Detail) => Promise<void>;
    /** Asks for the ticket again, after a lost answer. */
    recheck: () => void;
    isResolved: (now: Detail) => boolean;
    /** The id of whoever the ticket is assigned to. */
    holderOf: (now: Detail) => string | null;
}) {
    const clash = useClash();

    /** Start, escalate, resolve or message, while the ticket still allows it. */
    const act = async (
        send: () => Promise<unknown>,
        {
            isTooLate = isResolved,
            onTooLate,
            mustWarn = () => false,
        }: {
            isTooLate?: (now: Detail) => boolean;
            /** It moved on, and the page already shows the newest ticket. */
            onTooLate?: () => void;
            /**
             * The fresh read brought something the form has to say first. Then
             * nothing is sent, and the form stays open with the newest ticket.
             */
            mustWarn?: (now: Detail) => boolean;
        } = {},
    ): Promise<SaveResult> => {
        let fresh: Detail | undefined;
        let warned = false;
        const result = await decide({
            read: async () => (fresh = await read()),
            show: async now => {
                await show(now);
                onTooLate?.();
            },
            recheck,
            send: async () => {
                if (fresh === undefined || !mustWarn(fresh)) return send();
                warned = true;
                await show(fresh);
            },
            // The newest history line may be the SLA clock, so name nobody.
            takenBy: now => (isTooLate(now) ? "someone else" : null),
            title: () => "This ticket has already moved on",
        });
        return warned ? "kept" : result;
    };

    /** `from` is who held the ticket when the form opened. */
    const assign = async (
        from: string | null,
        send: () => Promise<unknown>,
        onReload: () => void,
    ): Promise<SaveResult> => {
        const newest = await checkClash({
            read,
            found: now =>
                isResolved(now)
                    ? "reload"
                    : (holderOf(now) ?? null) === from
                      ? "none"
                      : "ask",
            ask: clash.ask,
            reload: now => {
                void show(now);
                onReload();
            },
        });
        if (!newest) return "kept";
        return sendOnce(async () => {
            try {
                await send();
            } catch (thrown) {
                // It changed between our read and our save.
                if (toApiClientError(thrown).status === 409) recheck();
                throw thrown;
            }
        }, recheck);
    };

    return { act, assign, clashDialog: clash.dialog };
}
