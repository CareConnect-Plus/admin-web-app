import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { financeKeys } from "@/features/finance/api/financeQueries";
import type { Activity } from "@/features/finance/types";
import { ApiClientError } from "@/lib/api/errors";

import { act, mustBeSaved, refusedBy } from "./act";

// covers: spec 0010 AC-5, AC-6

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const failure = (status: number, code = "OOPS") =>
    new ApiClientError({ status, code, message: "Server words" });

type Thing = { status: string; history?: Activity[] };
const KEY = financeKeys.record("mandates", "one");

/** Acts on a thing that must still be pending. */
function start(now: Thing | Error, send = vi.fn(async () => {})) {
    const queryClient = new QueryClient();
    const recheck = vi.fn();
    const onGone = vi.fn();
    const result = act<Thing>({
        queryClient,
        section: "mandates",
        id: "one",
        read: async () => {
            if (now instanceof Error) throw now;
            return now;
        },
        allowed: ({ status }) => status === "PENDING",
        send,
        recheck,
        onGone,
    });
    return { queryClient, recheck, onGone, send, result };
}

beforeEach(() => vi.clearAllMocks());

describe("act", () => {
    it("sends once while the record can still take the action", async () => {
        const { result, send } = start({ status: "PENDING" });
        expect(await result).toBe("saved");
        expect(send).toHaveBeenCalledOnce();
    });

    it("sends nothing, shows the newest record and says who changed it (AC-5)", async () => {
        const now: Thing = {
            status: "CANCELLED",
            history: [
                {
                    id: "1",
                    at: "2027-01-01T10:00:00Z",
                    actorName: "Kemi Olusanya",
                    event: "CANCELLED",
                    note: null,
                },
            ],
        };
        const { result, send, queryClient } = start(now);
        expect(await result).toBe("kept");
        expect(send).not.toHaveBeenCalled();
        expect(queryClient.getQueryData(KEY)).toEqual(now);
        expect(notify.warning).toHaveBeenCalledWith(
            "Already changed by Kemi Olusanya",
            expect.any(String),
        );
    });

    it("sends nothing when the read before it fails (AC-5)", async () => {
        const { result, send } = start(failure(500));
        expect(await result).toBe("kept");
        expect(send).not.toHaveBeenCalled();
        expect(notify.error).toHaveBeenCalledOnce();
    });

    it("says a deleted record is gone, and sends nothing", async () => {
        const { result, send, onGone } = start(failure(404));
        expect(await result).toBe("kept");
        expect(onGone).toHaveBeenCalledOnce();
        expect(send).not.toHaveBeenCalled();
    });

    it("checks the record after a 500, and never sends again (AC-6)", async () => {
        const send = vi.fn(async () => {
            throw failure(500);
        });
        const { result, recheck } = start({ status: "PENDING" }, send);
        expect(await result).toBe("kept");
        expect(send).toHaveBeenCalledOnce();
        expect(recheck).toHaveBeenCalledOnce();
    });
});

describe("refusedBy", () => {
    const codes = { NAME_IN_USE: "Another one has this name." };

    it("hands back the answer when the save works", async () => {
        expect(await refusedBy(codes, async () => "done")).toBe("done");
    });

    it("turns a code it knows into a refusal with our words", async () => {
        await expect(
            refusedBy(codes, async () => {
                throw failure(409, "NAME_IN_USE");
            }),
        ).rejects.toMatchObject({
            status: 422,
            message: "Another one has this name.",
        });
    });

    it("leaves any other failure as it was", async () => {
        await expect(
            refusedBy(codes, async () => {
                throw failure(409, "SOMETHING_ELSE");
            }),
        ).rejects.toMatchObject({ status: 409, message: "Server words" });
    });
});

describe("mustBeSaved", () => {
    it("lets a saved action through", () => {
        expect(() => mustBeSaved("saved")).not.toThrow();
    });

    it("keeps the window open when nothing was saved, with no second message", () => {
        expect(() => mustBeSaved("kept")).toThrow();
        expect(notify.error).not.toHaveBeenCalled();
    });

    it("shows a refusal, as the window has no field for it", () => {
        expect(() => mustBeSaved({ refused: "Too late" })).toThrow();
        expect(notify.error).toHaveBeenCalledWith("Too late");
    });
});
