import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

/*
 * Runs and new records that were sent and have no answer (spec 0010 AC-16,
 * AC-22). Each is kept from just before it is sent, so leaving the page or
 * signing out does not lose it, and nobody in this tab sends one twice by
 * accident. Reloading the tab clears them. Only these names, never amounts.
 */

/** What the API cannot tell apart from a repeat. */
export type Run = "payouts" | "collection" | "invoice" | "deduction";
/** `unanswered`: it may have gone through, so the admin must check first. */
export type RunState = "sending" | "unanswered";

type RunsState = { byKey: Record<string, RunState> };
const initialState: RunsState = { byKey: {} };

/** Apart for each organisation: another one can sign in to the same tab. */
export const runKey = (
    user: { tenantSlug: string | null; organisationName: string } | null,
    run: Run,
) => `${user?.tenantSlug || user?.organisationName || ""}:${run}`;

const runsSlice = createSlice({
    name: "runs",
    initialState,
    reducers: {
        runSent(state, { payload }: PayloadAction<string>) {
            state.byKey[payload] = "sending";
        },
        runLost(state, { payload }: PayloadAction<string>) {
            state.byKey[payload] = "unanswered";
        },
        /** Any answer, also a refusal, says what happened. */
        runAnswered(state, { payload }: PayloadAction<string>) {
            delete state.byKey[payload];
        },
    },
    selectors: {
        selectRun: (state, key: string): RunState | null =>
            state.byKey[key] ?? null,
    },
});

export const { runSent, runLost, runAnswered } = runsSlice.actions;
export const { selectRun } = runsSlice.selectors;
export default runsSlice.reducer;
