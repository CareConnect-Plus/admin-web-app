import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClientError } from "@/lib/api/errors";

import { checkClash, decide, decidedBy, newestFirst, sendOnce } from "./saving";

// covers: spec 0011 AC-5 (decision check), AC-24 (clash check), and lost answers

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const failure = (
    status: number | null,
    code = "OOPS",
    message = "Server words",
) => new ApiClientError({ status, code, message });
const entry = (at: string, actorName: string | null) => ({
    id: at,
    event: "SIGNED_OFF",
    actorName,
    at,
    note: null,
});

beforeEach(() => vi.clearAllMocks());

describe("sendOnce", () => {
    it("says saved, and reads nothing again, when the server answers", async () => {
        const recheck = vi.fn();
        expect(await sendOnce(async () => {}, recheck)).toBe("saved");
        expect(recheck).not.toHaveBeenCalled();
    });

    it.each([
        [null, "NETWORK"],
        [null, "TIMEOUT"],
        [502, "UNKNOWN"],
        [504, "UNKNOWN"],
    ])(
        "sends once and reads the record again after %s %s",
        async (status, code) => {
            const send = vi.fn().mockRejectedValue(failure(status, code));
            const recheck = vi.fn();
            expect(await sendOnce(send, recheck)).toBe("kept");
            expect(send).toHaveBeenCalledTimes(1);
            expect(recheck).toHaveBeenCalledTimes(1);
            expect(notify.error).toHaveBeenCalledWith(
                "We could not confirm this was saved.",
                "Check the record before trying again.",
            );
        },
    );

    it.each([400, 422])(
        "hands a %i's words to the form, with no toast",
        async status => {
            expect(
                await sendOnce(() => Promise.reject(failure(status)), vi.fn()),
            ).toEqual({ refused: "Server words" });
            expect(notify.error).not.toHaveBeenCalled();
        },
    );

    it("shows any other refusal, and keeps what was typed", async () => {
        const recheck = vi.fn();
        expect(
            await sendOnce(() => Promise.reject(failure(403)), recheck),
        ).toBe("kept");
        expect(notify.error).toHaveBeenCalledWith("Server words");
        expect(recheck).not.toHaveBeenCalled();
    });

    it("adds no second message when the session ended", async () => {
        expect(
            await sendOnce(
                () => Promise.reject(failure(401, "SESSION_ENDED")),
                vi.fn(),
            ),
        ).toBe("kept");
        expect(notify.error).not.toHaveBeenCalled();
    });
});

describe("who decided", () => {
    const history = [
        entry("2027-01-01T08:00:00Z", "Sarah Eze"),
        entry("2027-01-01T10:00:00Z", "Helen Adeyemi"),
    ];

    it("sorts newest first and leaves the given list alone", () => {
        expect(newestFirst(history).map(h => h.actorName)).toEqual([
            "Helen Adeyemi",
            "Sarah Eze",
        ]);
        expect(history[0].actorName).toBe("Sarah Eze");
    });

    it("prefers the record's name, then the newest entry, then no name", () => {
        expect(decidedBy("Kemi Olusanya", history)).toBe("Kemi Olusanya");
        expect(decidedBy(null, history)).toBe("Helen Adeyemi");
        expect(decidedBy(null, [])).toBe("someone else");
    });
});

describe("decide", () => {
    type Rec = { by: string | null };
    const run = (read: () => Promise<Rec>, send = vi.fn()) => {
        const show = vi.fn().mockResolvedValue(undefined);
        const result = decide<Rec>({
            read,
            takenBy: now => now.by,
            show,
            send,
            recheck: vi.fn(),
        });
        return { result, show, send };
    };

    it("sends when nobody has decided", async () => {
        const { result, send } = run(
            async () => ({ by: null }),
            vi.fn().mockResolvedValue(undefined),
        );
        expect(await result).toBe("saved");
        expect(send).toHaveBeenCalledTimes(1);
    });

    it("shows their decision and sends nothing when someone has", async () => {
        const { result, send, show } = run(async () => ({ by: "Helen" }));
        expect(await result).toBe("kept");
        expect(send).not.toHaveBeenCalled();
        expect(show).toHaveBeenCalledWith({ by: "Helen" });
    });

    it("sends nothing when the check fails", async () => {
        const { result, send } = run(() => Promise.reject(failure(500)));
        expect(await result).toBe("kept");
        expect(send).not.toHaveBeenCalled();
        expect(notify.error).toHaveBeenCalledWith(
            "Nothing was saved",
            expect.any(String),
        );
    });

    it("shows a 409's own words when nobody else has decided", async () => {
        const { result, show } = run(
            async () => ({ by: null }),
            vi.fn().mockRejectedValue(failure(409)),
        );
        expect(await result).toBe("kept");
        expect(show).not.toHaveBeenCalled();
        expect(notify.error).toHaveBeenCalledWith("Server words");
        expect(notify.warning).not.toHaveBeenCalled();
    });
});

describe("checkClash", () => {
    const run = (
        clash: "none" | "ask" | "reload",
        answer: "save" | "reload" | "cancel" = "cancel",
    ) => {
        const ask = vi.fn().mockResolvedValue(answer);
        const reload = vi.fn();
        const result = checkClash({
            read: async () => "newest",
            found: () => clash,
            ask,
            reload,
        });
        return { result, ask, reload };
    };

    it("goes on without asking when nothing changed", async () => {
        const { result, ask } = run("none");
        expect(await result).toBe("newest");
        expect(ask).not.toHaveBeenCalled();
    });

    it("goes on after Save anyway", async () => {
        const { result, ask } = run("ask", "save");
        expect(await result).toBe("newest");
        expect(ask).toHaveBeenCalledWith(true);
    });

    it("stops on Cancel, and leaves what was typed", async () => {
        const { result, reload } = run("ask", "cancel");
        expect(await result).toBeNull();
        expect(reload).not.toHaveBeenCalled();
    });

    it("stops on Reload, and shows the newest record", async () => {
        const { result, ask, reload } = run("reload", "reload");
        expect(await result).toBeNull();
        expect(ask).toHaveBeenCalledWith(false); // Saving is not offered.
        expect(reload).toHaveBeenCalledWith("newest");
    });
});
