import { afterEach, describe, expect, it, vi } from "vitest";

import { apiConfig } from "@/lib/api/config";

import { logDevCode, sentTo } from "./challenge";

// covers: spec 0002 AC-14 (devCode only in the console, never in production),
// AC-9 ("your email" when the masked email is empty)

const challenge = {
    challengeId: "c1",
    maskedEmail: "k***@careconnect.test",
    codeExpiresInSeconds: 600,
    resendAvailableInSeconds: 60,
    resendsRemaining: 5,
    devCode: "123456",
};

afterEach(() => vi.restoreAllMocks());

describe("logDevCode", () => {
    it("logs the code once on dev", () => {
        const info = vi.spyOn(console, "info").mockImplementation(() => {});
        logDevCode(challenge);
        expect(info).toHaveBeenCalledTimes(1);
        expect(info).toHaveBeenCalledWith(
            "[dev] Sign in code for k***@careconnect.test: 123456",
        );
    });

    it("logs nothing without a code", () => {
        const info = vi.spyOn(console, "info").mockImplementation(() => {});
        logDevCode({ ...challenge, devCode: null });
        logDevCode({ ...challenge, devCode: "" });
        expect(info).not.toHaveBeenCalled();
    });

    it("logs nothing in production", () => {
        const info = vi.spyOn(console, "info").mockImplementation(() => {});
        vi.spyOn(apiConfig, "appEnv", "get").mockReturnValue("production");
        logDevCode(challenge);
        expect(info).not.toHaveBeenCalled();
    });

    it("logs nothing in a production build even when the app env says development", () => {
        // NEXT_PUBLIC_APP_ENV unset falls back to "development".
        const info = vi.spyOn(console, "info").mockImplementation(() => {});
        vi.spyOn(apiConfig, "appEnv", "get").mockReturnValue("development");
        vi.stubEnv("NODE_ENV", "production");
        try {
            logDevCode(challenge);
        } finally {
            vi.unstubAllEnvs();
        }
        expect(info).not.toHaveBeenCalled();
    });
});

describe("sentTo", () => {
    it("falls back to 'your email'", () => {
        expect(sentTo({ maskedEmail: "  " })).toBe("your email");
        expect(sentTo({ maskedEmail: "a***@x.com" })).toBe("a***@x.com");
    });
});
