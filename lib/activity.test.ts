import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getLastActivityAt, startActivityTracking } from "@/lib/activity";

// covers: spec 0017 AC-15 (the click and key tracker, shared between tabs)

let stop: () => void;
let otherTab: BroadcastChannel;
beforeEach(() => {
    stop = startActivityTracking();
    otherTab = new BroadcastChannel("cc.activity");
});
afterEach(() => {
    stop();
    otherTab.close();
    vi.restoreAllMocks();
});

describe("startActivityTracking", () => {
    it.each([
        ["click", () => new MouseEvent("click")],
        ["keydown", () => new KeyboardEvent("keydown", { key: "a" })],
    ])("counts a %s until it is stopped", (_name, event) => {
        const now = vi.spyOn(Date, "now");
        const later = getLastActivityAt() + 60_000;
        now.mockReturnValue(later);
        window.dispatchEvent(event());
        expect(getLastActivityAt()).toBe(later);

        stop();
        now.mockReturnValue(later + 60_000);
        window.dispatchEvent(event());
        expect(getLastActivityAt()).toBe(later);
    });

    it("hears other tabs, and never goes back in time", async () => {
        const later = getLastActivityAt() + 500_000;
        otherTab.postMessage(later);
        await vi.waitFor(() => expect(getLastActivityAt()).toBe(later));

        otherTab.postMessage(later - 1000);
        otherTab.postMessage("not a time");
        otherTab.postMessage(later + 1);
        await vi.waitFor(() => expect(getLastActivityAt()).toBe(later + 1));
    });

    it("still counts this tab where BroadcastChannel is missing", () => {
        stop();
        vi.stubGlobal("BroadcastChannel", undefined);
        stop = startActivityTracking();
        vi.unstubAllGlobals();

        const later = getLastActivityAt() + 60_000;
        vi.spyOn(Date, "now").mockReturnValue(later);
        window.dispatchEvent(new MouseEvent("click"));
        expect(getLastActivityAt()).toBe(later);
    });

    it("counts a click whose handler stops the event", () => {
        const button = document.body.appendChild(
            document.createElement("button"),
        );
        button.addEventListener("click", event => event.stopPropagation());
        const later = getLastActivityAt() + 60_000;
        vi.spyOn(Date, "now").mockReturnValue(later);
        button.click();
        button.remove();
        expect(getLastActivityAt()).toBe(later);
    });

    it("tells other tabs the time and nothing else", async () => {
        const heard: unknown[] = [];
        otherTab.onmessage = ({ data }: MessageEvent<unknown>) => {
            heard.push(data);
        };
        const later = getLastActivityAt() + 900_000;
        vi.spyOn(Date, "now").mockReturnValue(later);
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "s" }));
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "e" }));
        await vi.waitFor(() => expect(heard).toEqual([later]));
    });
});
