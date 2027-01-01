/*
 * When the admin last clicked or pressed a key in any open portal tab (spec
 * 0017 AC-15). The admin shell runs the tracker, so every tab reports. Tabs
 * share only the time, never what was pressed.
 */

const CHANNEL = "cc.activity";
/** Typing would otherwise send a message for every key. */
const SHARE_EVERY_MS = 1000;

let lastActivityAt = Date.now();
let lastSharedAt = 0;
let channel: BroadcastChannel | null = null;

/** The newest activity this tab knows of, in epoch ms. */
export function getLastActivityAt(): number {
    return lastActivityAt;
}

/** Counts now as activity, and tells the other tabs. */
export function markActivity(): void {
    lastActivityAt = Date.now();
    if (!channel || lastActivityAt - lastSharedAt < SHARE_EVERY_MS) return;
    lastSharedAt = lastActivityAt;
    channel.postMessage(lastActivityAt);
}

/** Listens for clicks and keys here and in other tabs. Returns the stop. */
export function startActivityTracking(): () => void {
    const own =
        typeof BroadcastChannel === "undefined"
            ? null
            : new BroadcastChannel(CHANNEL);
    channel = own;
    if (own)
        own.onmessage = ({ data }: MessageEvent<unknown>) => {
            if (typeof data === "number")
                lastActivityAt = Math.max(lastActivityAt, data);
        };
    // Capture, so a handler that stops the event cannot hide it.
    window.addEventListener("click", markActivity, true);
    window.addEventListener("keydown", markActivity, true);
    return () => {
        window.removeEventListener("click", markActivity, true);
        window.removeEventListener("keydown", markActivity, true);
        own?.close();
        if (channel === own) channel = null;
    };
}
