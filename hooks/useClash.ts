"use client";

import * as React from "react";

import { toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

/**
 * Reads the record again just before a save. Null when that fails: the admin
 * has been told, and nothing may be saved. `onGone` answers a 404 instead, for
 * a record that can be deleted. `why` says what could not be checked.
 */
export async function readFresh<Data>(
    read: () => Promise<Data>,
    onGone?: () => void,
    why = "We could not check if someone else changed this record.",
): Promise<Data | null> {
    try {
        return await read();
    } catch (thrown) {
        const { code, status } = toApiClientError(thrown);
        if (status === 404 && onGone) onGone();
        else if (code !== "SESSION_ENDED")
            notify.error("Nothing was saved", `${why} Try again.`);
        return null;
    }
}

/**
 * What a check before saving found. `ask`: someone else changed it, so the
 * admin decides. `reload`: saving could not work any more.
 */
export type Clash = "none" | "ask" | "reload";
export type ClashAnswer = "save" | "reload" | "cancel";
type State = {
    open: boolean;
    /** False when saving could not work, so only Reload is offered. */
    canSave: boolean;
    resolve: (answer: ClashAnswer) => void;
};

/** Asks what to do about someone else's change, in a `ClashDialog`. */
export function useClash() {
    const [state, setState] = React.useState<State>({
        open: false,
        canSave: true,
        resolve: () => {},
    });
    return {
        ask: (canSave: boolean) =>
            new Promise<ClashAnswer>(resolve => {
                setState({ open: true, canSave, resolve });
            }),
        dialog: {
            open: state.open,
            canSave: state.canSave,
            onAnswer: (answer: ClashAnswer) => {
                setState(current => ({ ...current, open: false }));
                state.resolve(answer);
            },
        },
    };
}
