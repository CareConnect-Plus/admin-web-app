import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClientError } from "@/lib/api/errors";

import { useTicketSaves } from "./useTicketSaves";

// covers: spec 0016 AC-15, AC-16 and spec 0027 AC-12 (how a ticket is saved)

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

type Ticket = { resolved: boolean; holder: string | null };
const OPEN: Ticket = { resolved: false, holder: null };
const failure = (status: number | null, code = "X") =>
    new ApiClientError({ status, code, message: "Server words" });

const read = vi.fn<() => Promise<Ticket>>();
const show = vi.fn<(now: Ticket) => Promise<void>>();
const send = vi.fn<() => Promise<unknown>>();
const recheck = vi.fn();
const onReload = vi.fn();

const saves = () =>
    renderHook(() =>
        useTicketSaves<Ticket>({
            read,
            show,
            recheck,
            isResolved: now => now.resolved,
            holderOf: now => now.holder,
        }),
    ).result;

beforeEach(() => {
    vi.resetAllMocks();
    read.mockResolvedValue(OPEN);
    show.mockResolvedValue();
    send.mockResolvedValue({});
});

describe("act", () => {
    it("reads the ticket again, then sends once", async () => {
        expect(await saves().current.act(send)).toBe("saved");
        expect(send).toHaveBeenCalledOnce();
        expect(read.mock.invocationCallOrder[0]).toBeLessThan(
            send.mock.invocationCallOrder[0],
        );
    });

    it("sends nothing when the fresh read fails", async () => {
        read.mockRejectedValue(failure(500));
        expect(await saves().current.act(send)).toBe("kept");
        expect(send).not.toHaveBeenCalled();
        expect(notify.error).toHaveBeenCalledOnce();
    });

    it("shows the newest ticket in place of a save that is too late", async () => {
        const now = { ...OPEN, resolved: true };
        const onTooLate = vi.fn();
        read.mockResolvedValue(now);
        expect(await saves().current.act(send, { onTooLate })).toBe("kept");
        expect(send).not.toHaveBeenCalled();
        expect(show).toHaveBeenCalledWith(now);
        expect(onTooLate).toHaveBeenCalledOnce();
        expect(notify.warning).toHaveBeenCalledOnce();
    });

    it("does the same when it moves on between the read and the save", async () => {
        const now = { ...OPEN, resolved: true };
        read.mockResolvedValueOnce(OPEN).mockResolvedValue(now);
        send.mockRejectedValue(failure(409));
        expect(await saves().current.act(send)).toBe("kept");
        expect(send).toHaveBeenCalledOnce();
        expect(show).toHaveBeenCalledWith(now);
    });

    it("holds the save back, without a toast, when the form must warn", async () => {
        const result = await saves().current.act(send, {
            mustWarn: () => true,
        });
        expect(result).toBe("kept");
        expect(send).not.toHaveBeenCalled();
        expect(show).toHaveBeenCalledWith(OPEN);
        expect(notify.warning).not.toHaveBeenCalled();
        expect(notify.error).not.toHaveBeenCalled();
    });

    it("checks again, and never sends again, after a lost answer", async () => {
        send.mockRejectedValue(failure(null, "NETWORK"));
        expect(await saves().current.act(send)).toBe("kept");
        expect(send).toHaveBeenCalledOnce();
        expect(recheck).toHaveBeenCalledOnce();
    });

    it("hands a refusal to the form", async () => {
        send.mockRejectedValue(failure(422));
        expect(await saves().current.act(send)).toEqual({
            refused: "Server words",
        });
    });
});

describe("assign", () => {
    it("sends at once while the same person holds it", async () => {
        read.mockResolvedValue({ ...OPEN, holder: "a" });
        expect(await saves().current.assign("a", send, onReload)).toBe("saved");
        expect(send).toHaveBeenCalledOnce();
    });

    it.each([
        ["save", "saved", 1, 0],
        ["cancel", "kept", 0, 0],
        ["reload", "kept", 0, 1],
    ] as const)(
        "asks about a colleague's change, and follows %s",
        async (answer, expected, sent, reloaded) => {
            const now = { ...OPEN, holder: "b" };
            read.mockResolvedValue(now);
            const hook = saves();
            const saving = hook.current.assign("a", send, onReload);
            await waitFor(() =>
                expect(hook.current.clashDialog.open).toBe(true),
            );
            expect(hook.current.clashDialog.canSave).toBe(true);
            expect(send).not.toHaveBeenCalled();
            act(() => hook.current.clashDialog.onAnswer(answer));
            expect(await saving).toBe(expected);
            expect(send).toHaveBeenCalledTimes(sent);
            expect(onReload).toHaveBeenCalledTimes(reloaded);
        },
    );

    it("offers only Reload once the ticket is resolved", async () => {
        read.mockResolvedValue({ ...OPEN, resolved: true });
        const hook = saves();
        const saving = hook.current.assign(null, send, onReload);
        await waitFor(() => expect(hook.current.clashDialog.open).toBe(true));
        expect(hook.current.clashDialog.canSave).toBe(false);
        act(() => hook.current.clashDialog.onAnswer("reload"));
        expect(await saving).toBe("kept");
        expect(send).not.toHaveBeenCalled();
    });

    it("reads again when the server says it changed meanwhile", async () => {
        send.mockRejectedValue(failure(409));
        expect(await saves().current.assign(null, send, onReload)).toBe("kept");
        expect(recheck).toHaveBeenCalledOnce();
        expect(send).toHaveBeenCalledOnce();
    });
});
