import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { profileApi } from "@/features/profile/api/profileApi";
import { setSession } from "@/lib/api/session";
import { server } from "@/mocks/node";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0033 AC-3, AC-5 (the calls themselves)

const EMAIL = "platform@careconnect.test";

const signIn = async (email = EMAIL) =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );

beforeEach(() => signIn());

describe("profileApi", () => {
    it("sends the photo as a form, also after a token refresh", async () => {
        const types: (string | null)[] = [];
        server.use(
            http.post("*/sys/profile/photo", ({ request }) => {
                types.push(request.headers.get("Content-Type"));
                return types.length === 1
                    ? HttpResponse.json(
                          { error: "UNAUTHORIZED", message: "" },
                          { status: 401 },
                      )
                    : HttpResponse.json({});
            }),
        );
        await profileApi.uploadPhoto(
            new File(["x"], "me.png", { type: "image/png" }),
        );
        expect(types).toHaveLength(2);
        for (const type of types)
            expect(type).toMatch(/^multipart\/form-data; ?boundary=/);
    });

    it("lets the admin sign in without a code once it is off", async () => {
        const password = "Valid-Pass-123!";
        const before = await authApi.login({ email: EMAIL, password });
        expect(before.status).toBe("MFA_REQUIRED");

        const { challengeId } = await profileApi.requestMfaChange({
            enabled: false,
        });
        const next = await authApi.resend({ challengeId });
        const profile = await profileApi.verifyMfaChange({
            challengeId: next.challengeId,
            code: "123456",
        });
        expect(profile.mfaEnabled).toBe(false);

        const after = await authApi.login({ email: EMAIL, password });
        expect(after.status).toBe("AUTHENTICATED");
    });

    it("is not for tenant admins", async () => {
        await signIn("anyone@careconnect.test");
        await expect(profileApi.get()).rejects.toMatchObject({ status: 403 });
    });
});
