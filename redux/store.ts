import {
    type Action,
    configureStore,
    type ThunkAction,
} from "@reduxjs/toolkit";
import authReducer from "@/features/auth/reducer/authSlice";
import liveMapReducer from "@/features/visits/reducer/liveMapSlice";

export const store = configureStore({
    reducer: {
        auth: authReducer,
        liveMap: liveMapReducer,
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
