"use client";

import * as React from "react";

import { toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

/**
 * Reads the record again just before a save. Null when that fails: the admin
 * has been told, and nothing may be saved.
 */
export async function readFresh<Data>(
    read: () => Promise<Data>,
): Promise<Data | null> {
    try {
        return await read();
    } catch (thrown) {
        if (toApiClientError(thrown).code !== "SESSION_ENDED")
            notify.error(
                "Nothing was saved",
                "We could not check if someone else changed this record. Try again.",
            );
        return null;
    }
}

export type ClashAnswer = "save" | "reload" | "cancel";
type State = {
    open: boolean;
    /** False when saving could not work, so only Reload is offered. */
    canSave: boolean;
    resolve: (answer: ClashAnswer) => void;
};

/** Asks what to do about someone else's change, in a `ClashDialog` (AC-22). */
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
