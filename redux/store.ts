import {
    type Action,
    configureStore,
    type ThunkAction,
} from "@reduxjs/toolkit";
import lostAnnouncementReducer from "@/features/announcements/reducer/lostAnnouncementSlice";
import authReducer from "@/features/auth/reducer/authSlice";
import runsReducer from "@/features/finance/reducer/runsSlice";
import paymentsReducer from "@/features/tenants/reducer/paymentsSlice";
import liveMapReducer from "@/features/visits/reducer/liveMapSlice";

export const store = configureStore({
    reducer: {
        auth: authReducer,
        liveMap: liveMapReducer,
        lostAnnouncement: lostAnnouncementReducer,
        payments: paymentsReducer,
        runs: runsReducer,
    },
    middleware: getDefaultMiddleware => getDefaultMiddleware(),
});

export type AppDispatch = typeof store.dispatch;
export type RootState = ReturnType<typeof store.getState>;
export type AppThunk<ReturnType = void> = ThunkAction<
    ReturnType,
    RootState,
    unknown,
    Action<string>
>;
