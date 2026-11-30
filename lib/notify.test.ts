import { beforeEach, describe, expect, it, vi } from "vitest";

const { add } = vi.hoisted(() => ({ add: vi.fn() }));
vi.mock("@/components/ui/toast", () => ({ toast: { add } }));

import { notify } from "./notify";

// covers: AC-9 (tone timing, assertive errors, one toast per message)

describe("notify", () => {
    beforeEach(() => add.mockClear());

    it("auto closes success and info after 5 seconds, at low priority", () => {
        notify.success("Saved");
        notify.info("Heads up", "Details");

        expect(add).toHaveBeenNthCalledWith(1, {
            id: "success:Saved:",
            type: "success",
            title: "Saved",
            description: undefined,
            timeout: 5000,
            priority: "low",
        });
        expect(add.mock.calls[1][0]).toMatchObject({
            type: "info",
            description: "Details",
            timeout: 5000,
            priority: "low",
        });
    });

    it("keeps warning toasts until closed, politely", () => {
        notify.warning("Low balance");
        expect(add.mock.calls[0][0]).toMatchObject({
            type: "warning",
            timeout: 0,
            priority: "low",
        });
    });

    it("keeps error toasts until closed and announces them assertively", () => {
        notify.error("Could not save", "Try again");
        expect(add.mock.calls[0][0]).toMatchObject({
            type: "error",
            title: "Could not save",
            description: "Try again",
            timeout: 0,
            priority: "high",
        });
    });

    it("gives an identical repeat the same id, so it updates in place", () => {
        notify.error("Could not save", "Try again");
        notify.error("Could not save", "Try again");
        const [first, second] = add.mock.calls.map(call => call[0].id);
        expect(first).toBe(second);
    });

    it("gives different tones or bodies different ids", () => {
        notify.error("Could not save", "A");
        notify.error("Could not save", "B");
        notify.warning("Could not save", "A");
        const ids = new Set(add.mock.calls.map(call => call[0].id));
        expect(ids.size).toBe(3);
    });

    it("uses only the caller's text for title and body", () => {
        notify.error("Could not save", "Try again");
        const options = add.mock.calls[0][0] as Record<string, unknown>;
        expect(options.title).toBe("Could not save");
        expect(options.description).toBe("Try again");
    });
});
