"use client";

import * as React from "react";

import { authApi } from "@/features/auth/api/authApi";
import { logDevCode, sentTo } from "@/features/auth/challenge";
import type { Challenge } from "@/features/auth/types";
import { toApiClientError } from "@/lib/api/errors";

export const RESEND_LIMIT_MESSAGE =
    "You have requested too many codes. Please sign in again.";

export const CHALLENGE_INVALID_MESSAGE =
    "This sign in attempt is no longer valid. Please sign in again.";

/** Used when `RESEND_TOO_SOON` carries no `retryAfterSeconds`. */
const DEFAULT_RETRY_SECONDS = 60;

/** Which call the code step is running; verify and resend never overlap. */
export type CodeStepCall = "verify" | "resend" | null;

type UseResendCodeOptions = {
    challenge: Challenge;
    /** Shared with the verify controller, so the two never run together. */
    inFlightRef: React.RefObject<CodeStepCall>;
    /** False once the admin has left this challenge (AC-15a). */
    isCurrent: (challengeId: string) => boolean;
    /** A new challenge replaced this one. */
    onResent: (challenge: Challenge) => void;
    /** The challenge is over; back to the credentials step with this alert. */
    onEnd: (message: string) => void;
    /** A failure to show in the code step's danger alert. */
    onError: (message: string) => void;
};

function deadlineFrom(seconds: number) {
    return Date.now() + Math.max(0, seconds) * 1000;
}

/**
 * The resend control on the code step (spec 0002 AC-13). The countdown runs
 * from a deadline, so a throttled background tab still shows the right time,
 * and its timer stops on unmount.
 */
export function useResendCode({
    challenge,
    inFlightRef,
    isCurrent,
    onResent,
    onEnd,
    onError,
}: UseResendCodeOptions) {
    const [availableAt, setAvailableAt] = React.useState(() =>
        deadlineFrom(challenge.resendAvailableInSeconds),
    );
    const [now, setNow] = React.useState(() => Date.now());
    const [isResending, setIsResending] = React.useState(false);
    const [notice, setNotice] = React.useState<string | null>(null);
    const [resendCount, setResendCount] = React.useState(0);

    const secondsLeft = Math.max(0, Math.ceil((availableAt - now) / 1000));

    React.useEffect(() => {
        if (availableAt <= Date.now()) return;
        const timer = window.setInterval(() => {
            const current = Date.now();
            setNow(current);
            if (current >= availableAt) window.clearInterval(timer);
        }, 1000);
        return () => window.clearInterval(timer);
    }, [availableAt]);

    const restartCountdown = React.useCallback((seconds: number) => {
        const at = deadlineFrom(seconds);
        setNow(Date.now());
        setAvailableAt(at);
    }, []);

    const resend = React.useCallback(async () => {
        if (inFlightRef.current) return;
        const sentFor = challenge.challengeId;
        inFlightRef.current = "resend";
        setIsResending(true);
        try {
            const next = await authApi.resend({ challengeId: sentFor });
            if (!isCurrent(sentFor)) return;
            logDevCode(next);
            onResent(next);
            restartCountdown(next.resendAvailableInSeconds);
            setNotice(`We sent a new code to ${sentTo(next)}.`);
            setResendCount(count => count + 1);
        } catch (caught) {
            if (!isCurrent(sentFor)) return;
            const error = toApiClientError(caught);
            if (error.code === "RESEND_TOO_SOON") {
                const retry = error.details?.retryAfterSeconds;
                restartCountdown(
                    typeof retry === "number" ? retry : DEFAULT_RETRY_SECONDS,
                );
                return;
            }
            if (error.code === "RESEND_LIMIT") {
                onEnd(RESEND_LIMIT_MESSAGE);
                return;
            }
            if (error.code === "CHALLENGE_INVALID") {
                onEnd(CHALLENGE_INVALID_MESSAGE);
                return;
            }
            setNotice(null);
            onError(error.message);
        } finally {
            if (inFlightRef.current === "resend") inFlightRef.current = null;
            setIsResending(false);
        }
    }, [
        challenge.challengeId,
        inFlightRef,
        isCurrent,
        onResent,
        onEnd,
        onError,
        restartCountdown,
    ]);

    return {
        /** False once the server allows no more resends; hide the line. */
        canResend: challenge.resendsRemaining > 0,
        secondsLeft,
        isResending,
        resend,
        /** The info alert after a successful resend. */
        notice,
        clearNotice: React.useCallback(() => setNotice(null), []),
        /** Goes up on each successful resend; keys the info alert and focus. */
        resendCount,
    };
}
