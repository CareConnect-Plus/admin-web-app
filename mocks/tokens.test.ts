import { afterEach, describe, expect, it, vi } from "vitest";

import {
    MOCK_ACCESS_TTL_SECONDS,
    MOCK_REFRESH_TTL_SECONDS,
} from "@/mocks/config";
import {
    createMockToken,
    decodeBase64Url,
    encodeBase64Url,
    expiresAtIso,
    nowSeconds,
    readMockToken,
    verifyMockToken,
} from "@/mocks/tokens";

// covers: spec 0006 AC-19 (mock tokens carry kind, email, issue time)

afterEach(() => {
    vi.useRealTimers();
});

describe("base64url", () => {
    it("round trips unicode text with no padding or unsafe characters", () => {
        const text = "Ünïcødé ✓ ~~~???";

        const encoded = encodeBase64Url(text);

        expect(encoded).not.toMatch(/[+/=]/);
        expect(decodeBase64Url(encoded)).toBe(text);
    });

    it("returns null for input that is not base64", () => {
        expect(decodeBase64Url("%%%")).toBeNull();
    });
});

describe("mock tokens", () => {
    it("reads back the kind, email and issue time", () => {
        const token = createMockToken("access", "a@x.test", 1000);

        expect(token.startsWith("mock.")).toBe(true);
        expect(readMockToken(token)).toEqual({
            kind: "access",
            email: "a@x.test",
            iat: 1000,
        });
    });

    it.each([
        ["null", null],
        ["a token without the mock prefix", "eyJhbGciOi.x.y"],
        ["a prefix with garbage", "mock.%%%"],
        ["a payload that is not JSON", `mock.${encodeBase64Url("nope")}`],
        [
            "an unknown kind",
            `mock.${encodeBase64Url(JSON.stringify({ kind: "admin", email: "a", iat: 1 }))}`,
        ],
        [
            "a missing email",
            `mock.${encodeBase64Url(JSON.stringify({ kind: "access", iat: 1 }))}`,
        ],
    ])("refuses %s", (_label, token) => {
        expect(readMockToken(token)).toBeNull();
    });

    it("verifies a fresh token of the right kind", () => {
        const token = createMockToken("access", "a@x.test");

        expect(verifyMockToken(token, "access")?.email).toBe("a@x.test");
    });

    it("refuses a token of another kind (a refresh token used as a bearer)", () => {
        const token = createMockToken("refresh", "a@x.test");

        expect(verifyMockToken(token, "access")).toBeNull();
    });

    it("refuses an access token once its lifetime has passed", () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-06-01T00:00:00Z"));
        const token = createMockToken("access", "a@x.test");

        vi.advanceTimersByTime((MOCK_ACCESS_TTL_SECONDS - 1) * 1000);
        expect(verifyMockToken(token, "access")).not.toBeNull();

        vi.advanceTimersByTime(1000);
        expect(verifyMockToken(token, "access")).toBeNull();
    });

    it("gives the expiry as an ISO time from the issue time and lifetime", () => {
        const iat = Date.parse("2026-06-01T00:00:00Z") / 1000;

        expect(expiresAtIso("refresh", iat)).toBe(
            new Date((iat + MOCK_REFRESH_TTL_SECONDS) * 1000).toISOString(),
        );
    });

    it("counts time in whole seconds", () => {
        expect(Number.isInteger(nowSeconds())).toBe(true);
    });
});
