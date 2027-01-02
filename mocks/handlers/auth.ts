import { http, HttpResponse } from "msw/http";

import { stubMe } from "@/mocks/fixtures/stubMe";
import type {
    AuthResult,
    Challenge,
    LoginInput,
    Me,
    RefreshInput,
    ResendInput,
    Tokens,
    VerifyInput,
} from "@/features/auth/types";
import { apiUrl } from "@/lib/api/url";
import {
    MOCK_ACCESS_TTL_SECONDS,
    MOCK_IDLE_TIMEOUT_MINUTES,
} from "@/mocks/config";
import {
    DISABLED_EMAIL,
    EXPIRED_CODE,
    LOCKED_EMAIL,
    LOCKOUT_CODE,
    MOCK_DEV_CODE,
    MULTI_ORG_EMAIL,
    MULTI_ORG_ORGANISATIONS,
    STALE_CODE,
    SUSPENDED_EMAIL,
    WRONG_CODE,
    WRONG_PASSWORD,
} from "@/mocks/fixtures/auth";
import { apiError, bearerToken, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";
import {
    createMockToken,
    decodeBase64Url,
    encodeBase64Url,
    expiresAtIso,
    nowSeconds,
    verifyMockToken,
} from "@/mocks/tokens";

/*
 * The mock `auth` group (spec 0002 AC-19, spec 0006 AC-19). These handlers
 * hold the sign in STUB rules, and nothing else does. Every line that fakes a
 * backend rule is marked `STUB:`. The codes and shapes match the dev server.
 */

const AUTH = "/api/v1/admin/auth";

type ChallengePayload = {
    email: string;
    rememberDevice: boolean;
    resendsRemaining: number;
};

/** The resends a new challenge allows, as the backend does. */
export const MAX_RESENDS = 5; // STUB:

// STUB: the challenge id carries the email, the remember choice and the
// resends left, so verify and resend need no store.
export function createChallenge(payload: ChallengePayload): Challenge {
    const [name, domain] = payload.email.split("@"); // STUB:
    return {
        challengeId: `mock-challenge.${encodeBase64Url(JSON.stringify(payload))}`, // STUB:
        maskedEmail: `${name.slice(0, 1)}***@${domain ?? ""}`, // STUB:
        codeExpiresInSeconds: 600, // STUB:
        resendAvailableInSeconds: 60, // STUB:
        resendsRemaining: payload.resendsRemaining, // STUB:
        devCode: MOCK_DEV_CODE, // STUB:
    };
}

export function readChallenge(
    challengeId: string | undefined,
): ChallengePayload | null {
    if (!challengeId?.startsWith("mock-challenge.")) return null;
    const json = decodeBase64Url(challengeId.slice("mock-challenge.".length));
    if (!json) return null;
    try {
        const payload = JSON.parse(json) as Partial<ChallengePayload>;
        return typeof payload.email === "string"
            ? {
                  email: payload.email,
                  rememberDevice: !!payload.rememberDevice,
                  resendsRemaining:
                      typeof payload.resendsRemaining === "number"
                          ? payload.resendsRemaining
                          : MAX_RESENDS,
              }
            : null;
    } catch {
        return null;
    }
}

export const challengeInvalid = () =>
    apiError(
        400,
        "CHALLENGE_INVALID",
        "This sign-in attempt is no longer valid. Please sign in again.",
    );

/** STUB: the test codes that fail, as the backend fails them; null for the rest. */
export function refuseCode(code: string | undefined) {
    if (code === STALE_CODE) return challengeInvalid();
    if (code === EXPIRED_CODE) {
        return apiError(
            400,
            "CODE_EXPIRED",
            "This code has expired. Request a new one.",
        );
    }
    if (code === WRONG_CODE) {
        return apiError(400, "INVALID_CODE", "The code is incorrect.", {
            attemptsRemaining: 4,
        });
    }
    if (code === LOCKOUT_CODE) {
        return apiError(
            429,
            "TOO_MANY_ATTEMPTS",
            "Too many incorrect codes. Please sign in again.",
        );
    }
    return null;
}

/** STUB: a new code for a challenge; each uses one of the five resends. */
export function answerResend(challenge: ChallengePayload) {
    if (challenge.resendsRemaining <= 0) {
        return apiError(
            429,
            "RESEND_LIMIT",
            "Too many codes requested. Please sign in again.",
        );
    }
    return HttpResponse.json(
        createChallenge({
            ...challenge,
            resendsRemaining: challenge.resendsRemaining - 1,
        }),
    );
}

// STUB: a fresh mock token pair for this email.
function issueTokens(email: string, rememberDevice = false): Tokens {
    const me = stubMe(email); // STUB:
    const iat = nowSeconds(); // STUB:
    return {
        accessToken: createMockToken("access", me.email, iat), // STUB:
        tokenType: "Bearer", // STUB:
        expiresInSeconds: MOCK_ACCESS_TTL_SECONDS, // STUB:
        refreshToken: createMockToken("refresh", me.email, iat), // STUB:
        refreshExpiresAt: expiresAtIso("refresh", iat), // STUB:
        sessionId: me.sessionId, // STUB:
        idleTimeoutMinutes: MOCK_IDLE_TIMEOUT_MINUTES, // STUB:
        trustedDeviceToken: rememberDevice
            ? createMockToken("device", me.email, iat)
            : null, // STUB:
        trustedDeviceExpiresAt: rememberDevice
            ? expiresAtIso("device", iat)
            : null, // STUB:
        user: {
            id: me.id, // STUB:
            email: me.email, // STUB:
            fullName: me.fullName, // STUB:
            role: me.role, // STUB:
            portal: me.portal, // STUB:
            tenantSlug: me.tenantSlug, // STUB:
            organisationName: me.organisationName, // STUB:
        },
    };
}

const unauthorized = () =>
    apiError(
        401,
        "UNAUTHORIZED",
        "Your session is not valid. Please sign in again.",
    );

export const authHandlers = [
    http.post(apiUrl(`${AUTH}/login`), async ({ request }) => {
        await mockLatency();
        const body = await readJson<LoginInput>(request);
        const email = (body.email ?? "").trim().toLowerCase();

        // STUB: these test emails always fail the same way.
        if (email === LOCKED_EMAIL) {
            return apiError(
                429,
                "TOO_MANY_ATTEMPTS",
                "Too many failed attempts. Try again in 15 minutes.",
            );
        }
        if (email === DISABLED_EMAIL) {
            return apiError(
                403,
                "ACCOUNT_DISABLED",
                "This account is disabled.",
            );
        }
        if (email === SUSPENDED_EMAIL) {
            return apiError(
                403,
                "ORGANISATION_SUSPENDED",
                "This organisation is suspended.",
            );
        }
        if (email === MULTI_ORG_EMAIL && !body.tenantSlug) {
            return apiError(
                409,
                "ORGANISATION_REQUIRED",
                "Choose an organisation.",
                { organisations: MULTI_ORG_ORGANISATIONS },
            );
        }
        // STUB: this test password is always wrong.
        if (body.password === WRONG_PASSWORD) {
            return apiError(
                401,
                "INVALID_CREDENTIALS",
                "Invalid email or password.",
            );
        }
        // STUB: a live trusted device token for this email skips the code.
        const device = verifyMockToken(body.trustedDeviceToken, "device");
        // STUB: so does turning two-factor authentication off in My Profile.
        const mfaOff = getMockStore().accounts[email]?.mfaEnabled === false;
        if (mfaOff || (device && device.email === email)) {
            const result: AuthResult = {
                status: "AUTHENTICATED",
                challenge: null,
                session: issueTokens(email),
            };
            return HttpResponse.json(result);
        }
        // STUB: anything else asks for a code.
        const result: AuthResult = {
            status: "MFA_REQUIRED",
            challenge: createChallenge({
                email,
                rememberDevice: !!body.rememberDevice,
                resendsRemaining: MAX_RESENDS,
            }),
            session: null,
        };
        return HttpResponse.json(result);
    }),

    http.post(apiUrl(`${AUTH}/mfa/verify`), async ({ request }) => {
        await mockLatency();
        const body = await readJson<VerifyInput>(request);
        const challenge = readChallenge(body.challengeId);
        // STUB: an unknown challenge is no longer valid.
        if (!challenge) return challengeInvalid();
        const refused = refuseCode(body.code);
        if (refused) return refused;
        // STUB: any other code signs in.
        const result: AuthResult = {
            status: "AUTHENTICATED",
            challenge: null,
            session: issueTokens(challenge.email, challenge.rememberDevice),
        };
        return HttpResponse.json(result);
    }),

    http.post(apiUrl(`${AUTH}/mfa/resend`), async ({ request }) => {
        await mockLatency();
        const body = await readJson<ResendInput>(request);
        const challenge = readChallenge(body.challengeId);
        return challenge ? answerResend(challenge) : challengeInvalid();
    }),

    http.post(apiUrl(`${AUTH}/refresh`), async ({ request }) => {
        await mockLatency();
        const body = await readJson<RefreshInput>(request);
        // STUB: a refresh token lasts one day; each refresh issues a new pair.
        const refresh = verifyMockToken(body.refreshToken, "refresh");
        if (!refresh) return unauthorized();
        const tokens: Tokens = { ...issueTokens(refresh.email) };
        return HttpResponse.json(tokens);
    }),

    http.post(apiUrl(`${AUTH}/logout`), async () => {
        await mockLatency();
        return new HttpResponse(null, { status: 204 });
    }),

    http.get(apiUrl(`${AUTH}/me`), async ({ request }) => {
        await mockLatency();
        // STUB: the admin comes from the email inside the mock access token.
        const access = verifyMockToken(bearerToken(request), "access");
        if (!access) return unauthorized();
        const me: Me = stubMe(access.email);
        return HttpResponse.json(me);
    }),
];
