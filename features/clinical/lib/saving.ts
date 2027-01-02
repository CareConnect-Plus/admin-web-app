import type { Activity } from "@/features/clinical/types";
import { readFresh, type ClashAnswer } from "@/hooks/useClash";
import { toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

/*
 * The rules every clinical save follows (spec 0011 AC-5, AC-24). The admin has
 * already been told about anything that is not "saved", except a `refused` text,
 * which the form shows beside its field.
 */

/** `kept`: nothing is known to be saved, so what was typed stays. */
export type SaveResult = "saved" | "kept" | { refused: string };

/** No answer, or a gateway's answer: the save may still have gone through. */
const isLost = (code: string, status: number | null) =>
    code === "NETWORK" ||
    code === "TIMEOUT" ||
    status === 502 ||
    status === 504;

/**
 * Sends a save once. When no answer comes back it is never sent again: `recheck`
 * reads the record, which settles whether it was saved.
 */
export async function sendOnce(
    send: () => Promise<unknown>,
    recheck: () => void,
): Promise<SaveResult> {
    try {
        await send();
        return "saved";
    } catch (thrown) {
        const { code, status, message } = toApiClientError(thrown);
        if (code === "SESSION_ENDED") return "kept"; // That has its own toast.
        if (isLost(code, status)) {
            notify.error(
                "We could not confirm this was saved.",
                "Check the record before trying again.",
            );
            recheck();
            return "kept";
        }
        if (status === 400 || status === 422) return { refused: message };
        notify.error(message);
        return "kept";
    }
}

/** Newest first, whatever order the API used. */
export const newestFirst = (history: readonly Activity[]) =>
    history.toSorted((a, b) => b.at.localeCompare(a.at));

/** Who decided: the record's own field, else its newest history entry. */
export const decidedBy = (
    name: string | null | undefined,
    history: readonly Activity[],
) => name || newestFirst(history)[0]?.actorName || "someone else";

/**
 * Sends a clinical decision, after reading the record again. If someone else
 * got there first nothing is sent, and their decision shows instead.
 */
export async function decide<Record>({
    read,
    takenBy,
    show,
    send,
    recheck,
}: {
    read: () => Promise<Record>;
    /** Who already decided this, or null while it can still be decided. */
    takenBy: (now: Record) => string | null;
    show: (now: Record) => Promise<void>;
    send: () => Promise<unknown>;
    recheck: () => void;
}): Promise<SaveResult> {
    const tell = async (now: Record, who: string) => {
        await show(now);
        notify.warning(
            `Already decided by ${who}`,
            "Yours was not saved. The page now shows the newest record.",
        );
    };

    const now = await readFresh(read);
    if (!now) return "kept";
    const first = takenBy(now);
    if (first) {
        await tell(now, first);
        return "kept";
    }

    let taken = false;
    const result = await sendOnce(async () => {
        try {
            await send();
        } catch (thrown) {
            // A 409 means someone decided between our read and our save.
            const error = toApiClientError(thrown);
            if (error.status !== 409) throw error;
            const latest = await read().catch(() => null);
            const who = latest && takenBy(latest);
            if (!latest || !who) throw error;
            taken = true;
            await tell(latest, who);
        }
    }, recheck);
    return taken ? "kept" : result;
}

/**
 * Reads a record again before changing its settings, and asks when someone else
 * changed them. Returns the newest record when the save may go on, else null.
 */
export async function checkClash<Record>({
    read,
    found,
    ask,
    reload,
}: {
    read: () => Promise<Record>;
    /** `reload`: saving could not work any more. */
    found: (now: Record) => "none" | "ask" | "reload";
    ask: (canSave: boolean) => Promise<ClashAnswer>;
    /** Shows the newest record in place of what was typed. */
    reload: (now: Record) => void;
}): Promise<Record | null> {
    const now = await readFresh(read);
    if (!now) return null;
    const clash = found(now);
    if (clash === "none") return now;
    const answer = await ask(clash === "ask");
    if (answer === "reload") reload(now);
    return answer === "save" ? now : null;
}
