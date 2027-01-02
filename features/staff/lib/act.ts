import type { Activity, StaffDetail } from "@/features/staff/types";
import { decide, decidedBy, type SaveResult } from "@/lib/saving";

/**
 * One action on a person or a staff type (spec 0012 AC-5). The record is read
 * again first. Nothing is sent when that fails, or when it no longer matches
 * what the admin was looking at: the newest record then shows, with who
 * changed it. The history is read only when something did change.
 */
export function actOn<Data>({
    read,
    history,
    same,
    show,
    send,
    recheck,
    onTaken,
    onGone,
}: {
    read: () => Promise<Data>;
    history: () => Promise<Activity[]>;
    /** True while it is still as the admin saw it. */
    same: (now: Data) => boolean;
    show: (now: Data) => Promise<void>;
    send: () => Promise<unknown>;
    /** Settles whether a lost answer was saved. Reads everything again. */
    recheck: () => void;
    /** Someone else got there first, and the newest record now shows. */
    onTaken?: () => void;
    onGone?: () => void;
}): Promise<SaveResult> {
    return decide({
        read: async () => {
            const now = await read();
            return same(now)
                ? { now, by: null }
                : {
                      now,
                      by: decidedBy(null, await history().catch(() => [])),
                  };
        },
        takenBy: ({ by }) => by,
        show: async ({ now }) => {
            await show(now);
            onTaken?.();
        },
        send,
        recheck,
        title: who => `Already changed by ${who}`,
        onGone,
    });
}

/** Email and role must go back with every save, so both must be known. */
export const canBeEdited = ({ staff }: StaffDetail) =>
    Boolean(staff.email && staff.role);
