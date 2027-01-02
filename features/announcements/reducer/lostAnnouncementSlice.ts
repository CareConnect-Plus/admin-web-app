import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { AnnouncementInput } from "@/features/announcements/types";

/*
 * The last new announcement whose save got no answer (spec 0026 AC-7). It may
 * have gone out, so the next new one is checked against it first. It outlives
 * the form and the page, until a new announcement saves or the tab reloads.
 */
type LostAnnouncementState = { input: AnnouncementInput | null };
const initialState: LostAnnouncementState = { input: null };

const lostAnnouncementSlice = createSlice({
    name: "lostAnnouncement",
    initialState,
    reducers: {
        announcementLost(state, { payload }: PayloadAction<AnnouncementInput>) {
            state.input = payload;
        },
        newAnnouncementSaved(state) {
            state.input = null;
        },
    },
    selectors: { selectLostAnnouncement: state => state.input },
});

export const { announcementLost, newAnnouncementSaved } =
    lostAnnouncementSlice.actions;
export const { selectLostAnnouncement } = lostAnnouncementSlice.selectors;
export default lostAnnouncementSlice.reducer;
