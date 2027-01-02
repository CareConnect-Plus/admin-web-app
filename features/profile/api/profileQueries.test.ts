import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import type { MyProfile } from "@/features/profile/types";
import { setSession } from "@/lib/api/session";
import { createTestQueryClient } from "@/lib/test/TestProviders";
import { server } from "@/mocks/node";
import { createMockToken } from "@/mocks/tokens";

import {
    profileKeys,
    profileMutations,
    profileQueries,
    readProfile,
} from "./profileQueries";

// covers: spec 0033 AC-5, AC-9 (the setting shown is the server's newest)

const PROFILE = "*/api/v1/admin/sys/profile";

beforeEach(async () =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken(
                "refresh",
                "platform@careconnect.test",
            ),
        }),
    ),
);

/** Starts a read that answers "on" only once it is let go. */
async function startSlowRead(
    queryClient: ReturnType<typeof createTestQueryClient>,
) {
    let letGo = () => {};
    const held = new Promise<void>(resolve => (letGo = resolve));
    let reached = () => {};
    const arrived = new Promise<void>(resolve => (reached = resolve));
    server.use(
        http.get(
            PROFILE,
            async () => {
                reached();
                await held;
                return HttpResponse.json({ mfaEnabled: true });
            },
            { once: true },
        ),
    );
    const read = queryClient.prefetchQuery(profileQueries.me());
    await arrived;
    return async () => {
        letGo();
        await read;
    };
}

const cached = (queryClient: ReturnType<typeof createTestQueryClient>) =>
    queryClient.getQueryData<MyProfile>(profileKeys.me());

describe("readProfile", () => {
    it("asks the server even when the cache is fresh", async () => {
        const queryClient = createTestQueryClient();
        await queryClient.prefetchQuery(profileQueries.me());
        expect(cached(queryClient)?.mfaEnabled).toBe(true);
        server.use(
            http.get(PROFILE, () => HttpResponse.json({ mfaEnabled: false })),
        );
        expect((await readProfile(queryClient))?.mfaEnabled).toBe(false);
        expect(cached(queryClient)?.mfaEnabled).toBe(false);
    });

    it("does not reuse a read that began before the change", async () => {
        const queryClient = createTestQueryClient();
        const finishOldRead = await startSlowRead(queryClient);
        server.use(
            http.get(PROFILE, () => HttpResponse.json({ mfaEnabled: false })),
        );
        expect((await readProfile(queryClient))?.mfaEnabled).toBe(false);
        await finishOldRead();
        expect(cached(queryClient)?.mfaEnabled).toBe(false);
    });

    it("gives null, and keeps what is on screen, when the read fails", async () => {
        const queryClient = createTestQueryClient();
        await queryClient.prefetchQuery(profileQueries.me());
        server.use(http.get(PROFILE, () => HttpResponse.error()));
        expect(await readProfile(queryClient)).toBeNull();
        expect(cached(queryClient)?.mfaEnabled).toBe(true);
    });
});

describe("profileMutations", () => {
    it("keeps a verified setting over an older read still running", async () => {
        const queryClient = createTestQueryClient();
        const finishOldRead = await startSlowRead(queryClient);
        server.use(
            http.post(`${PROFILE}/mfa/verify`, () =>
                HttpResponse.json({ mfaEnabled: false }),
            ),
        );
        await queryClient
            .getMutationCache()
            .build(queryClient, profileMutations.verifyMfaChange(queryClient))
            .execute({ challengeId: "any", code: "123456" });
        await finishOldRead();
        expect(cached(queryClient)?.mfaEnabled).toBe(false);
    });

    it.each(["nobody", "another admin"])(
        "drops an upload's answer after signing out, with %s signed in since",
        async next => {
            const queryClient = createTestQueryClient();
            await queryClient.prefetchQuery(profileQueries.me());
            let answer = () => {};
            const held = new Promise<void>(resolve => (answer = resolve));
            server.use(
                http.post(`${PROFILE}/photo`, async () => {
                    await held;
                    return HttpResponse.json({ fullName: "First Admin" });
                }),
            );
            const upload = queryClient
                .getMutationCache()
                .build(queryClient, profileMutations.uploadPhoto(queryClient))
                .execute(new File(["x"], "me.png", { type: "image/png" }));
            await Promise.resolve();

            queryClient.clear(); // As signing out does.
            const theirs = { fullName: "Second Admin" } as MyProfile;
            if (next === "another admin")
                queryClient.setQueryData(profileKeys.me(), theirs);
            answer();
            await upload;
            expect(cached(queryClient)).toEqual(
                next === "another admin" ? theirs : undefined,
            );
        },
    );
});
