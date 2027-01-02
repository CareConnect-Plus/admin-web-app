"use client";

import * as React from "react";

import { selectUser } from "@/features/auth/reducer/authSlice";
import {
    runAnswered,
    runKey,
    runLost,
    runSent,
    selectRun,
    type Run,
} from "@/features/finance/reducer/runsSlice";
import { sendOnce, type SaveResult } from "@/lib/saving";
import { useAppDispatch, useAppSelector } from "@/redux/hook";

/**
 * Something that must not be sent twice by accident (spec 0010 AC-16, AC-22).
 * It is blocked while one is on its way, and after a lost answer until the
 * admin ticks that they checked. `RunBlock` shows that tick.
 */
export function useRun(run: Run) {
    const dispatch = useAppDispatch();
    const key = useAppSelector(state => runKey(selectUser(state), run));
    const state = useAppSelector(now => selectRun(now, key));
    const [checked, setChecked] = React.useState(false);

    /** `lost`: no answer came, so the page now asks the admin to check. */
    const send = async (
        call: () => Promise<unknown>,
        recheck: () => void,
    ): Promise<SaveResult | "lost"> => {
        let lost = false;
        // Marked first: this page may be gone before the answer comes.
        dispatch(runSent(key));
        const result = await sendOnce(call, recheck, {
            money: true,
            onLost: () => {
                lost = true;
            },
        });
        dispatch(lost ? runLost(key) : runAnswered(key));
        setChecked(false); // A tick is good for one try.
        return lost ? "lost" : result;
    };

    return {
        state,
        checked,
        setChecked,
        /** Why it cannot be sent now, or null. */
        blocked:
            state === "sending"
                ? "The last one is still being sent"
                : state === "unanswered" && !checked
                  ? "Confirm that you checked the list first"
                  : null,
        send,
    };
}
