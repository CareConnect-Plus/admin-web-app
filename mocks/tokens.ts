import {
    MOCK_ACCESS_TTL_SECONDS,
    MOCK_DEVICE_TTL_SECONDS,
    MOCK_REFRESH_TTL_SECONDS,
} from "@/mocks/config";

/*
 * Mock tokens (spec 0006 AC-19): `mock.<base64url of JSON>`, not a real JWT.
 * The payload carries the kind, the email and the issue time (epoch seconds),
 * so the handlers can tell who is calling and whether the token expired.
 */

export type MockTokenKind = "access" | "refresh" | "device";

export type MockTokenPayload = {
    kind: MockTokenKind;
    email: string;
    iat: number;
};

const TTL_SECONDS: Record<MockTokenKind, number> = {
    access: MOCK_ACCESS_TTL_SECONDS,
    refresh: MOCK_REFRESH_TTL_SECONDS,
    device: MOCK_DEVICE_TTL_SECONDS,
};

export function encodeBase64Url(value: string): string {
    const bytes = new TextEncoder().encode(value);
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary)
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
}

export function decodeBase64Url(value: string): string | null {
    try {
        const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
        const binary = atob(base64);
        const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
        return new TextDecoder().decode(bytes);
    } catch {
        return null;
    }
}

export const nowSeconds = () => Math.floor(Date.now() / 1000);

export function createMockToken(
    kind: MockTokenKind,
    email: string,
    iat: number = nowSeconds(),
): string {
    return `mock.${encodeBase64Url(JSON.stringify({ kind, email, iat }))}`;
}

export function readMockToken(token: string | null | undefined) {
    if (!token?.startsWith("mock.")) return null;
    const json = decodeBase64Url(token.slice("mock.".length));
    if (!json) return null;
    try {
        const payload = JSON.parse(json) as Partial<MockTokenPayload>;
        if (
            (payload.kind !== "access" &&
                payload.kind !== "refresh" &&
                payload.kind !== "device") ||
            typeof payload.email !== "string" ||
            typeof payload.iat !== "number"
        ) {
            return null;
        }
        return payload as MockTokenPayload;
    } catch {
        return null;
    }
}

/** The token's payload when it is of this kind and not expired, else null. */
export function verifyMockToken(
    token: string | null | undefined,
    kind: MockTokenKind,
): MockTokenPayload | null {
    const payload = readMockToken(token);
    if (!payload || payload.kind !== kind) return null;
    return nowSeconds() < payload.iat + TTL_SECONDS[kind] ? payload : null;
}

export function expiresAtIso(kind: MockTokenKind, iat: number): string {
    return new Date((iat + TTL_SECONDS[kind]) * 1000).toISOString();
}
