import { createSlice, PayloadAction } from "@reduxjs/toolkit";

import type { AdminUser } from "@/features/auth/types";
import type { Permission } from "@/features/permissions/types";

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
        /** Replaces the signed in admin's permissions. Does nothing when signed out. */
        setPermissions(state, action: PayloadAction<Permission[]>) {
            if (state.user) {
                state.user.permissions = action.payload;
            }
        },
        /**
         * An admin's new photo. Does nothing once they have signed out, so a
         * late answer never lands on whoever signed in next.
         */
        setAvatarUrl(
            state,
            action: PayloadAction<{ userId: string; avatarUrl: string | null }>,
        ) {
            if (state.user?.id === action.payload.userId) {
                state.user.avatarUrl = action.payload.avatarUrl;
            }
        },
        logout(state) {
            state.isAuthenticated = false;
            state.user = null;
            state.lastActivity = 0;
        },
    },
});

export const { login, logout, setAvatarUrl, setPermissions } =
    authSlice.actions;

export const selectIsAuthenticated = (state: { auth: AuthState }) =>
    state.auth.isAuthenticated;
export const selectUser = (state: { auth: AuthState }) => state.auth.user;
const NO_PERMISSIONS: Permission[] = [];
/** The signed in admin's permissions; empty when signed out. */
export const selectPermissions = (state: { auth: AuthState }) =>
    state.auth.user?.permissions ?? NO_PERMISSIONS;
/** The signed in admin's portal; null when signed out. */
export const selectPortal = (state: { auth: AuthState }) =>
    state.auth.user?.portal ?? null;
export const selectLastActivity = (state: { auth: AuthState }) =>
    state.auth.lastActivity;

export default authSlice.reducer;
