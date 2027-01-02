// @vitest-environment node
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { profileApi } from "@/features/profile/api/profileApi";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import {
    EXPIRED_CODE,
    WRONG_CODE,
    WRONG_PASSWORD,
} from "@/mocks/fixtures/auth";
import { mockedHandlers } from "@/mocks/handlers";
import { profileHandlers } from "@/mocks/handlers/profile";
import { server } from "@/mocks/node";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0033, the mock `profile` group answers as the API documents.
// In the node environment, as jsdom's File cannot reach the form parser.

const EMAIL = "platform@careconnect.test";

const signIn = async (email = EMAIL) =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );

beforeEach(() => signIn());

const image = (type = "image/png") => new File(["x"], "me", { type });

describe("mock profile: who may call (AC-13)", () => {
    const ENDPOINTS = [
        ["GET", ""],
        ["GET", "/logins"],
        ["POST", "/photo"],
        ["POST", "/password"],
        ["POST", "/mfa"],
        ["POST", "/mfa/verify"],
    ] as const;
    const call = (method: string, path: string, token?: string) =>
        fetch(apiUrl(`/api/v1/admin/sys/profile${path}`), {
            method,
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

    it.each(ENDPOINTS)(
        "refuses %s %s without a token",
        async (method, path) => {
            expect((await call(method, path)).status).toBe(401);
            expect((await call(method, path, "forged.token")).status).toBe(401);
        },
    );

    it.each(ENDPOINTS)(
        "refuses %s %s for a tenant admin",
        async (method, path) => {
            const { accessToken } = await authApi.refresh({
                refreshToken: createMockToken(
                    "refresh",
                    "anyone@careconnect.test",
                ),
            });
            expect((await call(method, path, accessToken)).status).toBe(403);
        },
    );
});

describe("mock profile: photo (AC-3)", () => {
    it("saves it for the profile and for the signed in admin", async () => {
        const { avatarUrl } = await profileApi.uploadPhoto(image());
        expect(avatarUrl).toBe(`data:image/png;base64,${btoa("x")}`);
        expect((await profileApi.get()).avatarUrl).toBe(avatarUrl);
        expect((await authApi.me()).avatarUrl).toBe(avatarUrl);
    });

    it("refuses what is not a PNG or JPG, changing nothing", async () => {
        await expect(
            profileApi.uploadPhoto(image("image/webp")),
        ).rejects.toMatchObject({ status: 400, code: "INVALID_IMAGE" });
        expect((await profileApi.get()).avatarUrl).toBeNull();
    });
});

describe("mock profile: password (AC-4)", () => {
    it.each([
        [
            WRONG_PASSWORD,
            "New-Pass-1234",
            "New-Pass-1234",
            "INCORRECT_PASSWORD",
        ],
        ["Old-Pass-1234", "New-Pass-1234", "Other", "PASSWORDS_DO_NOT_MATCH"],
        ["Old-Pass-1234", "Old-Pass-1234", "Old-Pass-1234", "PASSWORD_REUSED"],
    ])(
        "answers %s, %s, %s with %s",
        async (currentPassword, newPassword, confirmPassword, code) => {
            await expect(
                profileApi.changePassword({
                    currentPassword,
                    newPassword,
                    confirmPassword,
                }),
            ).rejects.toMatchObject({ status: 400, code });
        },
    );
});

describe("mock profile: email authentication (AC-5)", () => {
    it("changes nothing until the code is verified", async () => {
        const { challengeId } = await profileApi.requestMfaChange({
            enabled: false,
        });
        for (const [code, error] of [
            [WRONG_CODE, "INVALID_CODE"],
            [EXPIRED_CODE, "CODE_EXPIRED"],
        ]) {
            await expect(
                profileApi.verifyMfaChange({ challengeId, code }),
            ).rejects.toMatchObject({ code: error });
            expect((await profileApi.get()).mfaEnabled).toBe(true);
        }
        await profileApi.verifyMfaChange({ challengeId, code: "123456" });
        expect((await profileApi.get()).mfaEnabled).toBe(false);
    });

    it("refuses a change to the setting it already has", async () => {
        await expect(
            profileApi.requestMfaChange({ enabled: true }),
        ).rejects.toMatchObject({ status: 409, code: "NO_CHANGE" });
    });

    it("takes each code once, and only from the admin it was sent to", async () => {
        const mine = await profileApi.requestMfaChange({ enabled: false });
        const code = "123456";
        const invalid = { status: 400, code: "CHALLENGE_INVALID" };

        await signIn("access@careconnect.test");
        await profileApi.requestMfaChange({ enabled: false });
        await expect(
            profileApi.verifyMfaChange({ challengeId: mine.challengeId, code }),
        ).rejects.toMatchObject(invalid);

        await signIn();
        await profileApi.verifyMfaChange({
            challengeId: mine.challengeId,
            code,
        });
        await expect(
            profileApi.verifyMfaChange({ challengeId: mine.challengeId, code }),
        ).rejects.toMatchObject(invalid);
    });
});

// Only `profile` is mocked here, and this stands in for the real server.
describe("mock profile: resend with auth real (AC-6)", () => {
    beforeEach(() =>
        server.resetHandlers(
            ...profileHandlers,
            http.post(apiUrl("/api/v1/admin/auth/mfa/resend"), () =>
                HttpResponse.json({ challengeId: "from-the-real-server" }),
            ),
        ),
    );

    // Handlers given to `resetHandlers` stay until others are given.
    afterEach(() => server.resetHandlers(...mockedHandlers()));

    it("gives a new code for its own challenge, which then works", async () => {
        const { challengeId } = await profileApi.requestMfaChange({
            enabled: false,
        });
        const next = await authApi.resend({ challengeId });
        expect(next.resendsRemaining).toBe(4);
        const profile = await profileApi.verifyMfaChange({
            challengeId: next.challengeId,
            code: "123456",
        });
        expect(profile.mfaEnabled).toBe(false);
    });

    it("leaves a sign in challenge to the real server", async () => {
        const next = await authApi.resend({ challengeId: "a-real-challenge" });
        expect(next.challengeId).toBe("from-the-real-server");
    });
});
