import { afterEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { visitsApi } from "@/features/visits/api/visitsApi";
import type { VisitStatus } from "@/features/visits/types";
import { setSession } from "@/lib/api/session";
import { mockVisitId } from "@/mocks/fixtures/visits";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0017 AC-1 to AC-4, and the rules the screens rely on

const signIn = async (email = "anyone@careconnect.test") =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
afterEach(() => void vi.restoreAllMocks());
const PAGE = { page: 0, size: 6 };

describe("the mock visits group", () => {
    it("refuses a platform admin", async () => {
        await signIn("platform@careconnect.test");
        await expect(visitsApi.list(PAGE)).rejects.toMatchObject({
            status: 403,
        });
        await expect(visitsApi.liveMap()).rejects.toMatchObject({
            status: 403,
        });
    });

    it("lists newest first, but upcoming visits soonest first", async () => {
        await signIn();
        const refs = async (status?: VisitStatus) =>
            (
                await visitsApi.list({ ...PAGE, ...(status && { status }) })
            ).items.map(({ visitRef }) => visitRef);
        expect((await refs())[0]).toBe("VIS-00167");
        expect((await refs("UPCOMING"))[0]).toBe("VIS-00164");
    });

    it("refuses a status it does not know, and dates the wrong way round", async () => {
        await signIn();
        await expect(
            visitsApi.list({ ...PAGE, status: "SCHEDULED" as VisitStatus }),
        ).rejects.toMatchObject({ code: "INVALID_STATUS" });
        await expect(
            visitsApi.list({ ...PAGE, from: "2026-12-02", to: "2026-12-01" }),
        ).rejects.toMatchObject({ code: "INVALID_DATE_RANGE" });
    });

    it("makes one more visit a liveness concern after a minute", async () => {
        await signIn();
        const concerns = async () =>
            (await visitsApi.liveMap()).visits
                .filter(pin => pin.livenessStatus === "NEEDS_ATTENTION")
                .map(({ visitRef }) => visitRef);
        expect(await concerns()).toEqual(["VIS-00161"]);

        const later = Date.now() + 61_000;
        vi.spyOn(Date, "now").mockReturnValue(later);
        expect((await concerns()).sort()).toEqual(["VIS-00158", "VIS-00161"]);
    });

    it("answers 404 for an unknown visit", async () => {
        await signIn();
        await expect(visitsApi.detail(mockVisitId(1))).rejects.toMatchObject({
            code: "VISIT_NOT_FOUND",
        });
    });
});
