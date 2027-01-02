import type { QueryClient } from "@tanstack/react-query";

import {
    askAgain,
    showRecord,
    type Section,
} from "@/features/finance/api/financeQueries";
import type { Activity } from "@/features/finance/types";
import { ApiClientError, toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";
import { decide, decidedBy, type SaveResult } from "@/lib/saving";

/**
 * One action on one finance record (spec 0010 AC-5, AC-6). The record is read
 * again first. Nothing is sent when that fails, or when `allowed` no longer
 * holds: the page then shows the newest record and who changed it.
 */
export const act = <Data extends { history?: Activity[] }>({
    queryClient,
    section,
    id,
    read,
    allowed,
    send,
    recheck = () => askAgain(queryClient, section),
    onGone,
}: {
    queryClient: QueryClient;
    section: Section;
    id: string;
    read: () => Promise<Data>;
    allowed: (now: Data) => boolean;
    send: () => Promise<unknown>;
    /** Settles whether a lost answer was saved. Reads everything again. */
    recheck?: () => void;
    /** The record was deleted. */
    onGone?: () => void;
}) =>
    decide<Data>({
        read,
        takenBy: now =>
            allowed(now) ? null : decidedBy(null, now.history ?? []),
        show: now => showRecord(queryClient, section, id, now),
        send,
        recheck,
        title: who => `Already changed by ${who}`,
        money: true,
        onGone,
    });

/**
 * Sends a save whose answer may name one field, such as `NAME_IN_USE`. Those
 * codes become a refusal, which the form shows beside that field.
 */
export async function refusedBy<Data>(
    codes: Record<string, string>,
    send: () => Promise<Data>,
): Promise<Data> {
    try {
        return await send();
    } catch (thrown) {
        const error = toApiClientError(thrown);
        const message = codes[error.code];
        if (!message) throw error;
        throw new ApiClientError({ status: 422, code: error.code, message });
    }
}

/**
 * For a `ConfirmDialog`: it closes once the action is saved, and stays open
 * when nothing was. It has no field, so a refusal becomes a toast.
 */
export function mustBeSaved(result: SaveResult) {
    if (result === "saved") return;
    if (typeof result === "object") notify.error(result.refused);
    throw new Error("Nothing was saved");
}
