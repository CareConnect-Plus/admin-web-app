import { readFresh, type ClashAnswer } from "@/hooks/useClash";
import { toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

/*
 * The rules a save on a shared record follows (spec 0011 AC-5, AC-24, and spec
 * 0010 AC-5, AC-6). The admin has already been told about anything that is not
 * "saved", except a `refused` text, which the form shows beside its field.
 */

/** One line of a record's history, as far as saving needs it. */
type Entry = { at: string; actorName: string | null };

/** `kept`: nothing is known to be saved, so what was typed stays. */
export type SaveResult = "saved" | "kept" | { refused: string };

/** No answer, or a gateway's answer: the save may still have gone through. */
const isLost = (code: string, status: number | null, money: boolean) =>
    code === "NETWORK" ||
    code === "TIMEOUT" ||
    status === 502 ||
    status === 504 ||
    (money && (status === null || status >= 500));

type SendOptions = {
    /** The finance rule (spec 0010): any 5xx is a lost answer too. */
    money?: boolean;
    /** Says so in the form, in place of the toast. */
    onLost?: () => void;
};

/**
 * Sends a save once. When no answer comes back it is never sent again: `recheck`
 * reads the record, which settles whether it was saved.
 */
export async function sendOnce(
    send: () => Promise<unknown>,
    recheck: () => void,
    { money = false, onLost }: SendOptions = {},
): Promise<SaveResult> {
    try {
        await send();
        return "saved";
    } catch (thrown) {
        const { code, status, message } = toApiClientError(thrown);
        if (code === "SESSION_ENDED") return "kept"; // That has its own toast.
        if (isLost(code, status, money)) {
            if (onLost) onLost();
            else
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
export const newestFirst = <Line extends Entry>(history: readonly Line[]) =>
    history.toSorted((a, b) => b.at.localeCompare(a.at));

/** Who decided: the record's own field, else its newest history entry. */
export const decidedBy = (
    name: string | null | undefined,
    history: readonly Entry[],
) => name || newestFirst(history)[0]?.actorName || "someone else";

/**
 * Sends a decision, after reading the record again. If someone else
 * got there first nothing is sent, and their decision shows instead.
 */
export async function decide<Record>({
    read,
    takenBy,
    show,
    send,
    recheck,
    title = who => `Already decided by ${who}`,
    money = false,
    onGone,
}: {
    read: () => Promise<Record>;
    /** Who already decided this, or null while it can still be decided. */
    takenBy: (now: Record) => string | null;
    show: (now: Record) => Promise<void>;
    send: () => Promise<unknown>;
    recheck: () => void;
    /** The notice's title when someone else got there first. */
    title?: (who: string) => string;
    /**
     * The finance rules (spec 0010): any 5xx is a lost answer, and a 409 always
     * shows the newest record.
     */
    money?: boolean;
    /** The record was deleted. Without it a 404 is a failure like any other. */
    onGone?: () => void;
}): Promise<SaveResult> {
    const tell = async (now: Record, who: string) => {
        await show(now);
        notify.warning(
            title(who),
            "Yours was not saved. The page now shows the newest record.",
        );
    };

    const now = await readFresh(read, onGone);
    if (!now) return "kept";
    const first = takenBy(now);
    if (first) {
        await tell(now, first);
        return "kept";
    }

    let taken = false;
    const attempt = async () => {
        try {
            await send();
        } catch (thrown) {
            const error = toApiClientError(thrown);
            if (error.status === 404 && onGone) {
                taken = true;
                onGone();
                return;
            }
            // A 409 means someone decided between our read and our save.
            if (error.status !== 409) throw error;
            const latest = await read().catch(() => null);
            const who = latest && takenBy(latest);
            if (!latest || !who) {
                if (latest && money) await show(latest);
                throw error;
            }
            taken = true;
            await tell(latest, who);
        }
    };
    const result = await sendOnce(attempt, recheck, { money });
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
    onGone,
}: {
    read: () => Promise<Record>;
    /** `reload`: saving could not work any more. */
    found: (now: Record) => "none" | "ask" | "reload";
    ask: (canSave: boolean) => Promise<ClashAnswer>;
    /** Shows the newest record in place of what was typed. */
    reload: (now: Record) => void;
    /** The record was deleted. */
    onGone?: () => void;
}): Promise<Record | null> {
    const now = await readFresh(read, onGone);
    if (!now) return null;
    const clash = found(now);
    if (clash === "none") return now;
    const answer = await ask(clash === "ask");
    if (answer === "reload") reload(now);
    return answer === "save" ? now : null;
}
