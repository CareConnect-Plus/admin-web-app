import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClientError } from "@/lib/api/errors";

import { actOn } from "./act";

// covers: spec 0012 AC-5, AC-6

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));
beforeEach(() => vi.clearAllMocks());

const failure = (status: number | null, code = "OOPS") =>
    new ApiClientError({ status, code, message: "Server words" });

const setup = (changes: Partial<Parameters<typeof actOn<string>>[0]> = {}) => {
    const parts = {
        read: vi.fn().mockResolvedValue("same"),
        history: vi.fn().mockResolvedValue([
            { id: "1", event: "A", at: "2026-01-01", actorName: "Old" },
            { id: "2", event: "B", at: "2026-02-01", actorName: "Ada" },
        ]),
        same: (now: string) => now === "same",
        show: vi.fn().mockResolvedValue(undefined),
        send: vi.fn().mockResolvedValue(undefined),
        recheck: vi.fn(),
        onTaken: vi.fn(),
        onGone: vi.fn(),
        ...changes,
    };
    return { ...parts, run: () => actOn<string>(parts) };
};

describe("actOn", () => {
    it("sends once when nothing changed, without reading the history", async () => {
        const { run, send, history } = setup();
        expect(await run()).toBe("saved");
        expect(send).toHaveBeenCalledTimes(1);
        expect(history).not.toHaveBeenCalled();
    });

    it("sends nothing when it changed, and names who changed it last", async () => {
        const { run, send, show, onTaken } = setup({
            read: vi.fn().mockResolvedValue("other"),
        });
        expect(await run()).toBe("kept");
        expect(send).not.toHaveBeenCalled();
        expect(show).toHaveBeenCalledWith("other");
        expect(onTaken).toHaveBeenCalled();
        expect(notify.warning).toHaveBeenCalledWith(
            "Already changed by Ada",
            expect.any(String),
        );
    });

    it("says someone else when the history cannot be read", async () => {
        const { run } = setup({
            read: vi.fn().mockResolvedValue("other"),
            history: vi.fn().mockRejectedValue(failure(500)),
        });
        await run();
        expect(notify.warning).toHaveBeenCalledWith(
            "Already changed by someone else",
            expect.any(String),
        );
    });

    it("sends nothing when the record cannot be read first", async () => {
        const { run, send } = setup({
            read: vi.fn().mockRejectedValue(failure(500)),
        });
        expect(await run()).toBe("kept");
        expect(send).not.toHaveBeenCalled();
        expect(notify.error).toHaveBeenCalled();
    });

    it("never sends again after a lost answer, and reads instead", async () => {
        const send = vi.fn().mockRejectedValue(failure(null, "NETWORK"));
        const { run, recheck } = setup({ send });
        expect(await run()).toBe("kept");
        expect(send).toHaveBeenCalledTimes(1);
        expect(recheck).toHaveBeenCalledTimes(1);
    });

    it("leaves when the record is gone", async () => {
        const { run, send, onGone } = setup({
            read: vi.fn().mockRejectedValue(failure(404)),
        });
        expect(await run()).toBe("kept");
        expect(onGone).toHaveBeenCalledTimes(1);
        expect(send).not.toHaveBeenCalled();
    });
});
