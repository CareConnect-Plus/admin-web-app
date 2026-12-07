import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { describe, expect, it } from "vitest";

import {
    ApiClientError,
    isAccessDenied,
    isRetryable,
    MESSAGES,
    sessionEndedError,
    toApiClientError,
} from "@/lib/api/errors";

// covers: spec 0006 AC-2 (one error shape, body message wins, fallback copy)
// The same rules are exercised over the wire in client.test.ts.

function axiosErrorWith(status: number, data: unknown): AxiosError {
    const config = { headers: new AxiosHeaders() };
    const response = {
        status,
        data,
        statusText: "",
        headers: {},
        config,
    } as AxiosResponse;
    return new AxiosError("failed", undefined, config, undefined, response);
}

function axiosErrorWithCode(code: string): AxiosError {
    return new AxiosError("failed", code, { headers: new AxiosHeaders() });
}

describe("toApiClientError", () => {
    it("keeps the body's error code, message and details", () => {
        const error = toApiClientError(
            axiosErrorWith(400, {
                error: "VALIDATION_ERROR",
                message: "Enter a role name.",
                details: { field: "name" },
            }),
        );

        expect(error).toBeInstanceOf(ApiClientError);
        expect(error).toMatchObject({
            status: 400,
            code: "VALIDATION_ERROR",
            message: "Enter a role name.",
            details: { field: "name" },
        });
    });

    it("falls back to UNKNOWN when the body has a message but no code", () => {
        const error = toApiClientError(
            axiosErrorWith(409, { message: "Already exists." }),
        );

        expect(error).toMatchObject({
            code: "UNKNOWN",
            message: "Already exists.",
        });
    });

    it("uses the permission copy for a 403 whose body has no message", () => {
        const error = toApiClientError(
            axiosErrorWith(403, { error: "FORBIDDEN", message: "  " }),
        );

        expect(error.message).toBe(MESSAGES.PERMISSION_DENIED);
        expect(error.code).toBe("FORBIDDEN");
    });

    it("turns a body that is not an error shape into UNKNOWN with the status", () => {
        const error = toApiClientError(axiosErrorWith(502, "<html>"));

        expect(error).toMatchObject({
            status: 502,
            code: "UNKNOWN",
            message: MESSAGES.UNKNOWN,
        });
    });

    it("ignores details that are not an object", () => {
        const error = toApiClientError(
            axiosErrorWith(400, { error: "X", message: "m", details: "oops" }),
        );

        expect(error.details).toBeUndefined();
    });

    it.each(["ECONNABORTED", "ETIMEDOUT"])(
        "maps %s to TIMEOUT with no status",
        code => {
            const error = toApiClientError(axiosErrorWithCode(code));

            expect(error).toMatchObject({
                status: null,
                code: "TIMEOUT",
                message: MESSAGES.NETWORK,
            });
        },
    );

    it("maps a failure with no response to NETWORK", () => {
        const error = toApiClientError(axiosErrorWithCode("ERR_NETWORK"));

        expect(error).toMatchObject({
            status: null,
            code: "NETWORK",
            message: MESSAGES.NETWORK,
        });
    });

    it("maps anything that is not an axios error to UNKNOWN", () => {
        const error = toApiClientError(new TypeError("boom"));

        expect(error).toMatchObject({
            status: null,
            code: "UNKNOWN",
            message: MESSAGES.UNKNOWN,
        });
    });

    it("returns an ApiClientError unchanged", () => {
        const original = sessionEndedError();

        expect(toApiClientError(original)).toBe(original);
    });
});

describe("sessionEndedError", () => {
    it("is a 401 SESSION_ENDED with the session copy", () => {
        expect(sessionEndedError()).toMatchObject({
            status: 401,
            code: "SESSION_ENDED",
            message: MESSAGES.SESSION_ENDED,
        });
    });
});

describe("isAccessDenied", () => {
    const error = (status: number | null, code: string) =>
        new ApiClientError({ status, code, message: "m" });

    it("is true for any 403 and for PERMISSION_DENIED", () => {
        expect(isAccessDenied(error(403, "ANYTHING"))).toBe(true);
        expect(isAccessDenied(error(400, "PERMISSION_DENIED"))).toBe(true);
    });

    it("is false for other errors and for plain errors", () => {
        expect(isAccessDenied(error(401, "UNAUTHORIZED"))).toBe(false);
        expect(isAccessDenied(new Error("403"))).toBe(false);
    });
});

describe("isRetryable", () => {
    const error = (status: number | null, code: string) =>
        new ApiClientError({ status, code, message: "m" });

    it.each([
        [null, "NETWORK"],
        [null, "TIMEOUT"],
        [500, "UNKNOWN"],
        [503, "UNAVAILABLE"],
    ])("retries status %s / %s", (status, code) => {
        expect(isRetryable(error(status, code))).toBe(true);
    });

    it.each([
        [400, "VALIDATION_ERROR"],
        [401, "SESSION_ENDED"],
        [403, "PERMISSION_DENIED"],
        [404, "NOT_FOUND"],
        [null, "UNKNOWN"],
    ])("never retries status %s / %s", (status, code) => {
        expect(isRetryable(error(status, code))).toBe(false);
    });

    it("never retries something that is not an ApiClientError", () => {
        expect(isRetryable(new Error("500"))).toBe(false);
    });
});
