import { createSlice, PayloadAction } from "@reduxjs/toolkit";

import type { AdminUser } from "@/features/auth/types";

interface AuthState {
    isAuthenticated: boolean;
    user: AdminUser | null;
    lastActivity: number;
}

const initialState: AuthState = {
    isAuthenticated: false,
    user: null,
    lastActivity: Date.now(),
};

const authSlice = createSlice({
    name: "auth",
    initialState,
    reducers: {
        login(state, action: PayloadAction<AdminUser>) {
            state.isAuthenticated = true;
            state.user = action.payload;
            state.lastActivity = Date.now();
        },
        logout(state) {
            state.isAuthenticated = false;
            state.user = null;
            state.lastActivity = 0;
        },
    },
});

export const { login, logout } = authSlice.actions;

export const selectIsAuthenticated = (state: { auth: AuthState }) =>
    state.auth.isAuthenticated;
export const selectUser = (state: { auth: AuthState }) => state.auth.user;
export const selectLastActivity = (state: { auth: AuthState }) =>
    state.auth.lastActivity;

export default authSlice.reducer;
