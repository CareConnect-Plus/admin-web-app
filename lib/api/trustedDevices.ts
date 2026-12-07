import type { IsoDateTime } from "@/lib/api/types";

/*
 * Trusted device tokens (spec 0006 AC-9), in `localStorage` under
 * `cc.trustedDevices`, keyed by lowercased email. A token only skips the
 * emailed code for that email until it expires; it never grants a session by
 * itself. Expired entries are dropped when read.
 */

const STORAGE_KEY = "cc.trustedDevices";

type Entry = { token: string; expiresAt: IsoDateTime };
type Entries = Record<string, Entry>;

function storage(): Storage | null {
    try {
        return typeof window === "undefined" ? null : window.localStorage;
    } catch {
        return null;
    }
}

const keyFor = (email: string) => email.trim().toLowerCase();

function isLive(entry: unknown, now: number): entry is Entry {
    if (typeof entry !== "object" || entry === null) return false;
    const { token, expiresAt } = entry as Partial<Entry>;
    if (typeof token !== "string" || !token) return false;
    const at = Date.parse(expiresAt ?? "");
    return Number.isFinite(at) && at > now;
}

function readAll(now: number = Date.now()): Entries {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return {};
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return {};
    }
    if (typeof parsed !== "object" || parsed === null) return {};
    const live: Entries = {};
    for (const [email, entry] of Object.entries(parsed)) {
        if (isLive(entry, now)) live[email] = entry;
    }
    if (Object.keys(live).length !== Object.keys(parsed).length) {
        writeAll(live);
    }
    return live;
}

function writeAll(entries: Entries): void {
    const store = storage();
    if (!store) return;
    if (Object.keys(entries).length === 0) store.removeItem(STORAGE_KEY);
    else store.setItem(STORAGE_KEY, JSON.stringify(entries));
}

export function getTrustedDevice(email: string): string | null {
    const entries = readAll();
    return Object.hasOwn(entries, keyFor(email))
        ? entries[keyFor(email)].token
        : null;
}

export function saveTrustedDevice(
    email: string,
    token: string,
    expiresAt: IsoDateTime,
): void {
    const entries = readAll();
    entries[keyFor(email)] = { token, expiresAt };
    writeAll(entries);
}

export function forgetTrustedDevice(email: string): void {
    const entries = readAll();
    if (!Object.hasOwn(entries, keyFor(email))) return;
    delete entries[keyFor(email)];
    writeAll(entries);
}
