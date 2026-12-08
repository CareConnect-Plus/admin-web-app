import axios from "axios";

import type { ApiError } from "@/lib/api/types";

/*
 * The one error type every failed call rejects with (spec 0006 AC-2). The
 * body's `message` always wins; `MESSAGES` is the fallback copy when the body
 * has none.
 */

export const MESSAGES = {
    NETWORK:
        "We couldn't reach the server. Check your connection and try again.",
    UNKNOWN: "Something went wrong. Please try again.",
    PERMISSION_DENIED: "You don't have permission to do that.",
    SESSION_ENDED: "Your session has ended. Please sign in again.",
} as const;

/** Codes the client makes itself, on top of the backend's `error` codes. */
export const CLIENT_ERROR_CODES = [
    "NETWORK",
    "TIMEOUT",
    "UNKNOWN",
    "SESSION_ENDED",
] as const;

export class ApiClientError extends Error {
    readonly status: number | null;
    readonly code: string;
    readonly details?: Record<string, unknown>;

    constructor({
        status,
        code,
        message,
        details,
    }: {
        status: number | null;
        code: string;
        message: string;
        details?: Record<string, unknown>;
    }) {
        super(message);
        this.name = "ApiClientError";
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

function fallbackMessage(code: string, status: number | null): string {
    if (code === "NETWORK" || code === "TIMEOUT") return MESSAGES.NETWORK;
    if (code === "SESSION_ENDED") return MESSAGES.SESSION_ENDED;
    if (status === 403) return MESSAGES.PERMISSION_DENIED;
    return MESSAGES.UNKNOWN;
}

function isApiErrorBody(body: unknown): body is ApiError {
    if (typeof body !== "object" || body === null) return false;
    const { error, message } = body as Record<string, unknown>;
    return typeof error === "string" || typeof message === "string";
}

function nonEmpty(value: unknown): string | null {
    return typeof value === "string" && value.trim() !== "" ? value : null;
}

/** Turns anything a call can throw into an `ApiClientError`. */
export function toApiClientError(error: unknown): ApiClientError {
    if (error instanceof ApiClientError) return error;

    if (axios.isAxiosError(error)) {
        const response = error.response;
        if (response) {
            const status = response.status;
            const body: unknown = response.data;
            if (isApiErrorBody(body)) {
                const code = nonEmpty(body.error) ?? "UNKNOWN";
                const details =
                    typeof body.details === "object" && body.details !== null
                        ? (body.details as Record<string, unknown>)
                        : undefined;
                return new ApiClientError({
                    status,
                    code,
                    message:
                        nonEmpty(body.message) ?? fallbackMessage(code, status),
                    details,
                });
            }
            return new ApiClientError({
                status,
                code: "UNKNOWN",
                message: fallbackMessage("UNKNOWN", status),
            });
        }
        const code =
            error.code === "ECONNABORTED" || error.code === "ETIMEDOUT"
                ? "TIMEOUT"
                : "NETWORK";
        return new ApiClientError({
            status: null,
            code,
            message: fallbackMessage(code, null),
        });
    }

    return new ApiClientError({
        status: null,
        code: "UNKNOWN",
        message: MESSAGES.UNKNOWN,
    });
}

export function sessionEndedError(): ApiClientError {
    return new ApiClientError({
        status: 401,
        code: "SESSION_ENDED",
        message: MESSAGES.SESSION_ENDED,
    });
}

/** A 403, or the backend's `PERMISSION_DENIED`: show access denied, not retry. */
export function isAccessDenied(error: unknown): boolean {
    return (
        error instanceof ApiClientError &&
        (error.code === "PERMISSION_DENIED" || error.status === 403)
    );
}

/** Worth one retry: the network, a timeout, or a server error. Never a 4xx. */
export function isRetryable(error: unknown): boolean {
    if (!(error instanceof ApiClientError)) return false;
    if (error.code === "NETWORK" || error.code === "TIMEOUT") return true;
    return error.status !== null && error.status >= 500;
}

/** The normalised message for any thrown value, for an error toast's body. */
export function messageOf(error: unknown): string {
    return toApiClientError(error).message;
}
