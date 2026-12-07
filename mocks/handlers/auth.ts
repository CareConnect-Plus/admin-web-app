import { http, HttpResponse } from "msw/http";

import { stubMe } from "@/features/auth/stubMe";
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
    EXPIRED_CODE,
    LOCKED_EMAIL,
    WRONG_CODE,
    WRONG_PASSWORD,
} from "@/mocks/fixtures/auth";
import { apiError, bearerToken, mockLatency, readJson } from "@/mocks/respond";
import {
    createMockToken,
    decodeBase64Url,
    encodeBase64Url,
    expiresAtIso,
    nowSeconds,
    verifyMockToken,
} from "@/mocks/tokens";

/*
 * The mock `auth` group (spec 0006 AC-19). These handlers hold the sign in
 * STUB rules, and nothing else does. Every line that fakes a backend rule is
 * marked `STUB:`; every error code the backend has not confirmed is marked
 * `ASSUMED:`.
 */

const AUTH = "/api/v1/admin/auth";

type ChallengePayload = { email: string; rememberDevice: boolean };

// STUB: the challenge id carries the email, so verify knows who is signing in.
function createChallenge(payload: ChallengePayload): Challenge {
    const [name, domain] = payload.email.split("@"); // STUB:
    return {
        challengeId: `mock-challenge.${encodeBase64Url(JSON.stringify(payload))}`, // STUB:
        maskedEmail: `${name.slice(0, 1)}***@${domain ?? ""}`, // STUB:
        codeExpiresInSeconds: 300, // STUB:
        resendAvailableInSeconds: 30, // STUB:
        resendsRemaining: 3, // STUB:
        devCode: null, // STUB:
    };
}

function readChallenge(
    challengeId: string | undefined,
): ChallengePayload | null {
    if (!challengeId?.startsWith("mock-challenge.")) return null;
    const json = decodeBase64Url(challengeId.slice("mock-challenge.".length));
    if (!json) return null;
    try {
        const payload = JSON.parse(json) as Partial<ChallengePayload>;
        return typeof payload.email === "string"
            ? { email: payload.email, rememberDevice: !!payload.rememberDevice }
            : null;
    } catch {
        return null;
    }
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

        // STUB: this test email is always locked.
        if (email === LOCKED_EMAIL) {
            return apiError(403, "ACCOUNT_LOCKED", "This account is locked."); // ASSUMED: error code
        }
        // STUB: this test password is always wrong.
        if (body.password === WRONG_PASSWORD) {
            return apiError(
                401,
                "INVALID_CREDENTIALS",
                "Email or password is incorrect.",
            ); // ASSUMED: error code
        }
        // STUB: a live trusted device token for this email skips the code.
        const device = verifyMockToken(body.trustedDeviceToken, "device");
        if (device && device.email === email) {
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
            }),
            session: null,
        };
        return HttpResponse.json(result);
    }),

    http.post(apiUrl(`${AUTH}/mfa/verify`), async ({ request }) => {
        await mockLatency();
        const body = await readJson<VerifyInput>(request);
        const challenge = readChallenge(body.challengeId);
        if (!challenge) {
            return apiError(
                400,
                "CODE_EXPIRED",
                "This sign in attempt has expired. Please start again.",
            ); // ASSUMED: error code
        }
        // STUB: 000000 is an expired code, 111111 a wrong one.
        if (body.code === EXPIRED_CODE) {
            return apiError(400, "CODE_EXPIRED", "This code has expired."); // ASSUMED: error code
        }
        if (body.code === WRONG_CODE) {
            return apiError(400, "INVALID_CODE", "The code is incorrect.");
        }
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
        if (!challenge) {
            return apiError(
                400,
                "CODE_EXPIRED",
                "This sign in attempt has expired. Please start again.",
            ); // ASSUMED: error code
        }
        return HttpResponse.json(createChallenge(challenge));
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
