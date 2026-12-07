import axios, {
    type AxiosError,
    type AxiosInstance,
    type InternalAxiosRequestConfig,
} from "axios";

import type { Tokens } from "@/features/auth/types";
import { apiConfig } from "@/lib/api/config";
import {
    sessionEndedError,
    toApiClientError,
    ApiClientError,
} from "@/lib/api/errors";
import {
    getAccessToken,
    getPendingRefresh,
    getRefreshToken,
    sessionGeneration,
    setPendingRefresh,
    setSession,
} from "@/lib/api/session";
import { endSession } from "@/lib/api/sessionEnd";

/*
 * The one way the app calls the backend (spec 0006 AC-1, AC-2, AC-5).
 * `apiClient` adds the bearer token, refreshes it once on a 401, and turns
 * every failure into an `ApiClientError`. `refreshClient` is a bare instance
 * for the refresh call, so it never meets the 401 interceptor.
 */

declare module "axios" {
    interface AxiosRequestConfig {
        /** A public call: never send the bearer token, never refresh on 401. */
        skipAuth?: boolean;
        /** Never refresh on a 401 (sign out, and the reload restore's `/auth/me`). */
        skipRefresh?: boolean;
    }
}

type RetryConfig = InternalAxiosRequestConfig & {
    _sentBearer?: boolean;
    _retried?: boolean;
};

export const REQUEST_TIMEOUT_MS = 30_000;
export const REFRESH_PATH = "/api/v1/admin/auth/refresh";

function createInstance(): AxiosInstance {
    return axios.create({
        // The fetch adapter: the browser worker and the Vitest server both
        // intercept fetch, so tests take the same path as the app.
        adapter: "fetch",
        baseURL: apiConfig.baseUrl,
        timeout: REQUEST_TIMEOUT_MS,
        headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
        },
    });
}

export const apiClient = createInstance();
export const refreshClient = createInstance();

refreshClient.interceptors.response.use(undefined, (error: unknown) => {
    if (axios.isCancel(error)) throw error;
    throw toApiClientError(error);
});

apiClient.interceptors.request.use(config => {
    const request = config as RetryConfig;
    const token = getAccessToken();
    if (!request.skipAuth && token) {
        request.headers.set("Authorization", `Bearer ${token}`);
        request._sentBearer = true;
    }
    return request;
});

/**
 * One refresh per tab at a time. Every call that fails while it runs waits
 * for the same promise. Resolves with the new access token; rejects with
 * `SESSION_ENDED` after ending the session once.
 */
export function refreshAccessToken(): Promise<string> {
    const pending = getPendingRefresh();
    if (pending) return pending;

    const startedAt = sessionGeneration();
    const refresh = (async () => {
        const refreshToken = getRefreshToken();
        if (!refreshToken) throw sessionEndedError();
        const { data } = await refreshClient.post<Tokens>(
            REFRESH_PATH,
            { refreshToken },
            { skipAuth: true },
        );
        // The session ended or a new one began meanwhile: drop these tokens.
        if (sessionGeneration() !== startedAt) throw sessionEndedError();
        setSession(data);
        return data.accessToken;
    })()
        .catch((error: unknown) => {
            // Signed out or signed in again meanwhile: that is not an ending.
            if (sessionGeneration() === startedAt) {
                endSession({ reason: "expired" });
            }
            throw error instanceof ApiClientError &&
                error.code === "SESSION_ENDED"
                ? error
                : sessionEndedError();
        })
        .finally(() => {
            if (getPendingRefresh() === refresh) setPendingRefresh(null);
        });

    setPendingRefresh(refresh);
    return refresh;
}

apiClient.interceptors.response.use(undefined, async (error: unknown) => {
    if (axios.isCancel(error)) throw error;

    const axiosError = error as AxiosError;
    const request = axiosError.config as RetryConfig | undefined;
    const shouldRefresh =
        axios.isAxiosError(error) &&
        error.response?.status === 401 &&
        request !== undefined &&
        request._sentBearer === true &&
        !request._retried &&
        !request.skipAuth &&
        !request.skipRefresh;

    if (!shouldRefresh) throw toApiClientError(error);

    const token = await refreshAccessToken();
    request._retried = true;
    request.headers.set("Authorization", `Bearer ${token}`);
    return apiClient.request(request);
});
