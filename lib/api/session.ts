import type { Tokens } from "@/features/auth/types";
import type { IsoDateTime, SessionId } from "@/lib/api/types";

/*
 * The session tokens (spec 0006 AC-4). The access token lives in memory only.
 * The refresh token, its expiry and the session id live in `sessionStorage`
 * under `cc.session`, so a reload in the same tab can restore the session and
 * closing the tab ends it. Tokens never go to Redux, React Query, a log, or an
 * error message.
 *
 * Read `sessionStorage` only in effects and event handlers, never in render.
 */

const STORAGE_KEY = "cc.session";

type StoredSession = {
    refreshToken: string;
    refreshExpiresAt: IsoDateTime;
    sessionId: SessionId;
};

let accessToken: string | null = null;
let accessExpiresAt: number | null = null;
let idleTimeoutMinutes: number | null = null;
let generation = 0;
let pendingRefresh: Promise<string> | null = null;

function storage(): Storage | null {
    try {
        return typeof window === "undefined" ? null : window.sessionStorage;
    } catch {
        return null;
    }
}

function readStored(): StoredSession | null {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw) as Partial<StoredSession>;
        if (typeof parsed.refreshToken !== "string" || !parsed.refreshToken) {
            return null;
        }
        return {
            refreshToken: parsed.refreshToken,
            refreshExpiresAt: parsed.refreshExpiresAt ?? "",
            sessionId: parsed.sessionId ?? "",
        };
    } catch {
        return null;
    }
}

export function getAccessToken(): string | null {
    return accessToken;
}

/** When the access token expires, in epoch ms. */
export function getAccessExpiresAt(): number | null {
    return accessExpiresAt;
}

/** Minutes without activity before the server ends this session. */
export function getIdleTimeoutMinutes(): number | null {
    return idleTimeoutMinutes;
}

export function getRefreshToken(): string | null {
    return readStored()?.refreshToken ?? null;
}

/** Stores a new token pair, from verify or refresh. */
export function setSession(tokens: Tokens): void {
    accessToken = tokens.accessToken;
    accessExpiresAt = Date.now() + tokens.expiresInSeconds * 1000;
    idleTimeoutMinutes = tokens.idleTimeoutMinutes;
    const stored: StoredSession = {
        refreshToken: tokens.refreshToken,
        refreshExpiresAt: tokens.refreshExpiresAt,
        sessionId: tokens.sessionId,
    };
    storage()?.setItem(STORAGE_KEY, JSON.stringify(stored));
    generation += 1;
}

/** Forgets every token, and any refresh in flight. */
export function clearSession(): void {
    accessToken = null;
    accessExpiresAt = null;
    idleTimeoutMinutes = null;
    storage()?.removeItem(STORAGE_KEY);
    pendingRefresh = null;
    generation += 1;
}

/** A stored refresh token that is not past its `refreshExpiresAt`. */
export function hasStoredSession(now: number = Date.now()): boolean {
    const stored = readStored();
    if (!stored) return false;
    const expiresAt = Date.parse(stored.refreshExpiresAt);
    return Number.isFinite(expiresAt) && expiresAt > now;
}

/**
 * Goes up on every `setSession` and `clearSession`. A refresh that finishes
 * after it changed discards its tokens.
 */
export function sessionGeneration(): number {
    return generation;
}

/** The one refresh in flight for this tab, if any (spec 0006 AC-5). */
export function getPendingRefresh(): Promise<string> | null {
    return pendingRefresh;
}

export function setPendingRefresh(promise: Promise<string> | null): void {
    pendingRefresh = promise;
}
