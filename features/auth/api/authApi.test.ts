import { http } from "msw";
import { describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { setSession } from "@/lib/api/session";
import { getTrustedDevice, saveTrustedDevice } from "@/lib/api/trustedDevices";
import { apiUrl } from "@/lib/api/url";
import {
    EXPIRED_CODE,
    LOCKED_EMAIL,
    WRONG_CODE,
    WRONG_PASSWORD,
} from "@/mocks/fixtures/auth";
import { server } from "@/mocks/node";
import { createMockToken, readMockToken } from "@/mocks/tokens";

// covers: spec 0006 AC-9 (trusted device sent on login, dropped on 401),
// AC-19 (mock sign in rules), AC-8 (logout is a 204)

const EMAIL = "platform@careconnect.test";
const PASSWORD = "Valid-Pass-123!";
const AUTH = "/api/v1/admin/auth";
const FUTURE = "2099-01-01T00:00:00Z";

function loginBodies() {
    const bodies: Record<string, unknown>[] = [];
    server.use(
        http.post(apiUrl(`${AUTH}/login`), async ({ request }) => {
            bodies.push(
                (await request.clone().json()) as Record<string, unknown>,
            );
        }),
    );
    return bodies;
}

async function challengeFor(email = EMAIL, rememberDevice = false) {
    const result = await authApi.login({
        email,
        password: PASSWORD,
        rememberDevice,
    });
    if (!result.challenge) throw new Error("expected a challenge");
    return result.challenge;
}

describe("authApi.login (mock rules)", () => {
    it("asks for a code with a masked email", async () => {
        const result = await authApi.login({
            email: EMAIL,
            password: PASSWORD,
        });

        expect(result.status).toBe("MFA_REQUIRED");
        expect(result.session).toBeNull();
        expect(result.challenge?.maskedEmail).toBe("p***@careconnect.test");
    });

    it("refuses the locked email with ACCOUNT_LOCKED", async () => {
        await expect(
            authApi.login({ email: LOCKED_EMAIL, password: PASSWORD }),
        ).rejects.toMatchObject({ status: 403, code: "ACCOUNT_LOCKED" });
    });

    it("refuses the wrong password with INVALID_CREDENTIALS", async () => {
        await expect(
            authApi.login({ email: EMAIL, password: WRONG_PASSWORD }),
        ).rejects.toMatchObject({
            status: 401,
            code: "INVALID_CREDENTIALS",
            message: "Email or password is incorrect.",
        });
    });
});

describe("authApi.verify (mock rules)", () => {
    it("signs in with any other code, as the admin from the email", async () => {
        const challenge = await challengeFor();

        const result = await authApi.verify({
            challengeId: challenge.challengeId,
            code: "123456",
        });

        expect(result.status).toBe("AUTHENTICATED");
        expect(result.session?.user.email).toBe(EMAIL);
        expect(readMockToken(result.session?.accessToken)?.kind).toBe("access");
        expect(result.session?.trustedDeviceToken).toBeNull();
    });

    it("refuses the expired code", async () => {
        const challenge = await challengeFor();

        await expect(
            authApi.verify({
                challengeId: challenge.challengeId,
                code: EXPIRED_CODE,
            }),
        ).rejects.toMatchObject({ status: 400, code: "CODE_EXPIRED" });
    });

    it("refuses the wrong code", async () => {
        const challenge = await challengeFor();

        await expect(
            authApi.verify({
                challengeId: challenge.challengeId,
                code: WRONG_CODE,
            }),
        ).rejects.toMatchObject({ status: 400, code: "INVALID_CODE" });
    });

    it("refuses a challenge id it did not issue", async () => {
        await expect(
            authApi.verify({ challengeId: "forged", code: "123456" }),
        ).rejects.toMatchObject({ status: 400, code: "CODE_EXPIRED" });
    });

    it("issues a trusted device token when the admin asked to remember the device", async () => {
        const challenge = await challengeFor(EMAIL, true);

        const result = await authApi.verify({
            challengeId: challenge.challengeId,
            code: "123456",
        });

        expect(readMockToken(result.session?.trustedDeviceToken)?.kind).toBe(
            "device",
        );
        expect(result.session?.trustedDeviceExpiresAt).toEqual(
            expect.any(String),
        );
    });
});

describe("authApi.login with a trusted device", () => {
    it("sends the stored token for this email, whatever its case", async () => {
        const device = createMockToken("device", EMAIL);
        saveTrustedDevice(EMAIL, device, FUTURE);
        const bodies = loginBodies();

        const result = await authApi.login({
            email: "Platform@CareConnect.test",
            password: PASSWORD,
        });

        expect(bodies[0].trustedDeviceToken).toBe(device);
        expect(result.status).toBe("AUTHENTICATED");
    });

    it("sends no token for an email with none stored", async () => {
        saveTrustedDevice("other@x.test", "tok", FUTURE);
        const bodies = loginBodies();

        await authApi.login({ email: EMAIL, password: PASSWORD });

        expect(bodies[0]).not.toHaveProperty("trustedDeviceToken");
    });

    it("does not skip the code with another admin's device token", async () => {
        saveTrustedDevice(
            EMAIL,
            createMockToken("device", "kyc@careconnect.test"),
            FUTURE,
        );

        const result = await authApi.login({
            email: EMAIL,
            password: PASSWORD,
        });

        expect(result.status).toBe("MFA_REQUIRED");
    });

    it("forgets the stored token when login gets 401", async () => {
        saveTrustedDevice(EMAIL, createMockToken("device", EMAIL), FUTURE);

        await expect(
            authApi.login({ email: EMAIL, password: WRONG_PASSWORD }),
        ).rejects.toMatchObject({ status: 401 });

        expect(getTrustedDevice(EMAIL)).toBeNull();
    });

    it("keeps the stored token when login fails for another reason", async () => {
        saveTrustedDevice(LOCKED_EMAIL, "tok", FUTURE);

        await expect(
            authApi.login({ email: LOCKED_EMAIL, password: PASSWORD }),
        ).rejects.toMatchObject({ status: 403 });

        expect(getTrustedDevice(LOCKED_EMAIL)).toBe("tok");
    });
});

describe("authApi.resend, refresh, logout", () => {
    it("resends with a fresh challenge", async () => {
        const challenge = await challengeFor();

        const next = await authApi.resend({
            challengeId: challenge.challengeId,
        });

        expect(next.maskedEmail).toBe(challenge.maskedEmail);
    });

    it("refuses a refresh token that is not one", async () => {
        await expect(
            authApi.refresh({
                refreshToken: createMockToken("access", EMAIL),
            }),
        ).rejects.toMatchObject({ status: 401, code: "UNAUTHORIZED" });
    });

    it("signs out with no error", async () => {
        setSession(
            await authApi.refresh({
                refreshToken: createMockToken("refresh", EMAIL),
            }),
        );

        await expect(authApi.logout()).resolves.toBeUndefined();
    });
});
