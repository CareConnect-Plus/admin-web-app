import { act, renderHook } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { afterEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import type { Challenge } from "@/features/auth/types";
import { apiUrl } from "@/lib/api/url";
import { server } from "@/mocks/node";

import {
    CHALLENGE_INVALID_MESSAGE,
    type CodeStepCall,
    RESEND_LIMIT_MESSAGE,
    useResendCode,
} from "./useResendCode";

// covers: spec 0002 AC-13 (deadline countdown, resend, RESEND_TOO_SOON, the
// line hidden at 0 resends, no double press, no press during a verify),
// AC-12 (RESEND_LIMIT and CHALLENGE_INVALID end the challenge), AC-14 (the
// dev code is logged once per new challenge), AC-15a (a stale answer is
// ignored)

const RESEND = apiUrl("/api/v1/admin/auth/mfa/resend");

function challenge(overrides: Partial<Challenge> = {}): Challenge {
    return {
        challengeId: "test-challenge",
        maskedEmail: "k***@careconnect.test",
        codeExpiresInSeconds: 600,
        resendAvailableInSeconds: 60,
        resendsRemaining: 5,
        devCode: null,
        ...overrides,
    };
}

/** A real challenge from the mock login, so the mock resend accepts it. */
async function mockChallenge(): Promise<Challenge> {
    const result = await authApi.login({
        email: "kyc@careconnect.test",
        password: "Correct-Pass-123!",
    });
    if (!result.challenge) throw new Error("expected a challenge");
    return result.challenge;
}

function setup(
    start: Challenge,
    {
        busy = null,
        current = true,
    }: { busy?: CodeStepCall; current?: boolean } = {},
) {
    const inFlightRef: { current: CodeStepCall } = { current: busy };
    const onResent = vi.fn();
    const onEnd = vi.fn();
    const onError = vi.fn();
    const view = renderHook(() =>
        useResendCode({
            challenge: start,
            inFlightRef,
            isCurrent: id => current && id === start.challengeId,
            onResent,
            onEnd,
            onError,
        }),
    );
    return { ...view, inFlightRef, onResent, onEnd, onError };
}

function failResendWith(status: number, body: Record<string, unknown>) {
    server.use(http.post(RESEND, () => HttpResponse.json(body, { status })));
}

afterEach(() => {
    server.events.removeAllListeners();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("useResendCode countdown", () => {
    it("starts from the challenge's resendAvailableInSeconds", () => {
        vi.useFakeTimers();
        const { result } = setup(challenge({ resendAvailableInSeconds: 60 }));

        expect(result.current.secondsLeft).toBe(60);
    });

    it("counts down once a second and stops at 0", () => {
        vi.useFakeTimers();
        const { result } = setup(challenge({ resendAvailableInSeconds: 3 }));

        act(() => vi.advanceTimersByTime(1000));
        expect(result.current.secondsLeft).toBe(2);

        act(() => vi.advanceTimersByTime(5000));
        expect(result.current.secondsLeft).toBe(0);
        expect(vi.getTimerCount()).toBe(0);
    });

    it("shows the right time after a throttled background tab skips ticks", () => {
        vi.useFakeTimers();
        const { result } = setup(challenge({ resendAvailableInSeconds: 60 }));

        // The clock moves 30 s while no interval fires, then one tick lands.
        act(() => {
            vi.setSystemTime(Date.now() + 30_000);
            vi.advanceTimersByTime(1000);
        });

        expect(result.current.secondsLeft).toBe(29);
    });

    it("is at 0 straight away when resend is available now", () => {
        vi.useFakeTimers();
        const { result } = setup(challenge({ resendAvailableInSeconds: 0 }));

        expect(result.current.secondsLeft).toBe(0);
        expect(vi.getTimerCount()).toBe(0);
    });

    it("clears its timer on unmount", () => {
        vi.useFakeTimers();
        const { unmount } = setup(challenge({ resendAvailableInSeconds: 60 }));
        expect(vi.getTimerCount()).toBe(1);

        unmount();

        expect(vi.getTimerCount()).toBe(0);
    });
});

describe("useResendCode canResend", () => {
    it("allows resend while resends remain", () => {
        const { result } = setup(challenge({ resendsRemaining: 1 }));

        expect(result.current.canResend).toBe(true);
    });

    it("hides the resend line when no resends remain", () => {
        const { result } = setup(challenge({ resendsRemaining: 0 }));

        expect(result.current.canResend).toBe(false);
    });
});

describe("useResendCode resend", () => {
    it("swaps in the new challenge, says so, and restarts the countdown", async () => {
        const start = await mockChallenge();
        const { result, onResent, onError, inFlightRef } = setup({
            ...start,
            resendAvailableInSeconds: 0,
        });

        await act(async () => {
            await result.current.resend();
        });

        expect(onResent).toHaveBeenCalledTimes(1);
        const next = onResent.mock.calls[0][0] as Challenge;
        expect(next.resendsRemaining).toBe(start.resendsRemaining - 1);
        expect(result.current.notice).toBe(
            `We sent a new code to ${next.maskedEmail}.`,
        );
        expect(result.current.secondsLeft).toBe(next.resendAvailableInSeconds);
        expect(result.current.resendCount).toBe(1);
        expect(result.current.isResending).toBe(false);
        expect(inFlightRef.current).toBeNull();
        expect(onError).not.toHaveBeenCalled();
    });

    it("logs the new dev code to the console once", async () => {
        const info = vi.spyOn(console, "info").mockImplementation(() => {});
        const start = await mockChallenge();
        info.mockClear();
        const { result } = setup(start);

        await act(async () => {
            await result.current.resend();
        });

        expect(info).toHaveBeenCalledTimes(1);
        expect(info).toHaveBeenCalledWith(
            "[dev] Sign in code for k***@careconnect.test: 123456",
        );
    });

    it("uses 'your email' in the notice when the masked email is empty", async () => {
        server.use(
            http.post(RESEND, () =>
                HttpResponse.json(challenge({ maskedEmail: "" })),
            ),
        );
        const { result } = setup(challenge());

        await act(async () => {
            await result.current.resend();
        });

        expect(result.current.notice).toBe("We sent a new code to your email.");
    });

    it("clears the notice when asked", async () => {
        const { result } = setup(await mockChallenge());
        await act(async () => {
            await result.current.resend();
        });

        act(() => result.current.clearNotice());

        expect(result.current.notice).toBeNull();
    });

    it("ignores a press while a verify is running", async () => {
        const requests = vi.fn();
        server.events.on("request:start", ({ request }) => {
            if (request.url === RESEND) requests();
        });
        const { result, onResent, inFlightRef } = setup(challenge(), {
            busy: "verify",
        });

        await act(async () => {
            await result.current.resend();
        });

        expect(requests).not.toHaveBeenCalled();
        expect(onResent).not.toHaveBeenCalled();
        expect(inFlightRef.current).toBe("verify");
    });

    it("sends one request when pressed twice while the first is running", async () => {
        const requests = vi.fn();
        server.events.on("request:start", ({ request }) => {
            if (request.url === RESEND) requests();
        });
        const { result, onResent } = setup(await mockChallenge());

        await act(async () => {
            await Promise.all([
                result.current.resend(),
                result.current.resend(),
            ]);
        });

        expect(requests).toHaveBeenCalledTimes(1);
        expect(onResent).toHaveBeenCalledTimes(1);
    });

    it("ignores the answer when the admin has left the challenge", async () => {
        const { result, onResent, onEnd, onError, inFlightRef } = setup(
            await mockChallenge(),
            { current: false },
        );

        await act(async () => {
            await result.current.resend();
        });

        expect(onResent).not.toHaveBeenCalled();
        expect(onEnd).not.toHaveBeenCalled();
        expect(onError).not.toHaveBeenCalled();
        expect(result.current.notice).toBeNull();
        expect(inFlightRef.current).toBeNull();
    });

    it("ignores a stale error too", async () => {
        failResendWith(429, { error: "RESEND_LIMIT", message: "Limit." });
        const { result, onEnd } = setup(challenge(), { current: false });

        await act(async () => {
            await result.current.resend();
        });

        expect(onEnd).not.toHaveBeenCalled();
    });
});

describe("useResendCode errors", () => {
    it("restarts the countdown from retryAfterSeconds on RESEND_TOO_SOON", async () => {
        failResendWith(429, {
            error: "RESEND_TOO_SOON",
            message: "Wait.",
            details: { retryAfterSeconds: 30 },
        });
        const { result, onError, onEnd } = setup(
            challenge({ resendAvailableInSeconds: 0 }),
        );

        await act(async () => {
            await result.current.resend();
        });

        expect(result.current.secondsLeft).toBe(30);
        expect(onError).not.toHaveBeenCalled();
        expect(onEnd).not.toHaveBeenCalled();
        expect(result.current.notice).toBeNull();
    });

    it("waits 60 seconds when RESEND_TOO_SOON has no retryAfterSeconds", async () => {
        failResendWith(429, { error: "RESEND_TOO_SOON", message: "Wait." });
        const { result } = setup(challenge({ resendAvailableInSeconds: 0 }));

        await act(async () => {
            await result.current.resend();
        });

        expect(result.current.secondsLeft).toBe(60);
    });

    it("allows resend at once when retryAfterSeconds is 0", async () => {
        failResendWith(429, {
            error: "RESEND_TOO_SOON",
            message: "Wait.",
            details: { retryAfterSeconds: 0 },
        });
        const { result } = setup(challenge({ resendAvailableInSeconds: 0 }));

        await act(async () => {
            await result.current.resend();
        });

        expect(result.current.secondsLeft).toBe(0);
    });

    it("ends the challenge on RESEND_LIMIT", async () => {
        failResendWith(429, { error: "RESEND_LIMIT", message: "Limit." });
        const { result, onEnd, onError } = setup(challenge());

        await act(async () => {
            await result.current.resend();
        });

        expect(onEnd).toHaveBeenCalledWith(RESEND_LIMIT_MESSAGE);
        expect(onError).not.toHaveBeenCalled();
    });

    it("ends the challenge when the mock runs out of resends", async () => {
        const { result, onEnd } = setup({
            ...(await mockChallenge()),
            challengeId:
                "mock-challenge.eyJlbWFpbCI6Imt5Y0BjYXJlY29ubmVjdC50ZXN0IiwicmVtZW1iZXJEZXZpY2UiOmZhbHNlLCJyZXNlbmRzUmVtYWluaW5nIjowfQ",
        });

        await act(async () => {
            await result.current.resend();
        });

        expect(onEnd).toHaveBeenCalledWith(RESEND_LIMIT_MESSAGE);
    });

    it("ends the challenge on CHALLENGE_INVALID", async () => {
        failResendWith(400, { error: "CHALLENGE_INVALID", message: "Gone." });
        const { result, onEnd } = setup(challenge());

        await act(async () => {
            await result.current.resend();
        });

        expect(onEnd).toHaveBeenCalledWith(CHALLENGE_INVALID_MESSAGE);
    });

    it("shows the server's message for any other failure and stays on the step", async () => {
        failResendWith(500, {
            error: "SERVER_ERROR",
            message: "Mail is down.",
        });
        const { result, onError, onEnd, inFlightRef } = setup(challenge());

        await act(async () => {
            await result.current.resend();
        });

        expect(onError).toHaveBeenCalledWith("Mail is down.");
        expect(onEnd).not.toHaveBeenCalled();
        expect(result.current.notice).toBeNull();
        expect(result.current.isResending).toBe(false);
        expect(inFlightRef.current).toBeNull();
    });
});
