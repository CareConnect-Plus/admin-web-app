import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { logout } from "@/features/auth/reducer/authSlice";

/*
 * Which liveness concerns the live map has already seen (spec 0017 AC-14). It
 * outlives the page, so a concern that began while the admin was elsewhere
 * still raises a notice, and a dismissed one stays closed. Ids only: names come
 * from the map's own answer.
 */

export type Concern = {
    visitId: string;
    /** When the answer that first showed it arrived, in epoch ms. */
    noticedAt: number;
    /** Its notice is still waiting to be opened or dismissed. */
    open: boolean;
};

/** Null until the map's first answer since sign in. */
type LiveMapState = { concerns: Concern[] | null };

const initialState: LiveMapState = { concerns: null };

const liveMapSlice = createSlice({
    name: "liveMap",
    initialState,
    reducers: {
        /**
         * A successful answer's concerns. One the last answer did not have
         * opens a notice; the first answer of all only sets the start.
         */
        concernsReceived(
            state,
            {
                payload: { visitIds, at },
            }: PayloadAction<{ visitIds: string[]; at: number }>,
        ) {
            const known = state.concerns;
            state.concerns = visitIds.map(
                visitId =>
                    known?.find(concern => concern.visitId === visitId) ?? {
                        visitId,
                        noticedAt: at,
                        open: known !== null,
                    },
            );
        },
        /** The admin opened or dismissed this visit's notice. */
        noticeClosed(state, { payload }: PayloadAction<string>) {
            const concern = state.concerns?.find(
                ({ visitId }) => visitId === payload,
            );
            if (concern) concern.open = false;
        },
    },
    extraReducers: builder => {
        builder.addCase(logout, () => initialState);
    },
});

export const { concernsReceived, noticeClosed } = liveMapSlice.actions;

const NONE: Concern[] = [];
export const selectConcerns = (state: { liveMap: LiveMapState }) =>
    state.liveMap.concerns ?? NONE;

export default liveMapSlice.reducer;
