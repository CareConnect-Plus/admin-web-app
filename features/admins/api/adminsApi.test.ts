import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { adminsApi } from "@/features/admins/api/adminsApi";
import { server } from "@/mocks/node";

// covers: spec 0027 AC-11 (every page of active admins)

/** Answers with one admin a page, and records what was asked. */
function serve(totalPages: number) {
    const asked: string[] = [];
    server.use(
        http.get("*/sys/admins/directory", ({ request }) => {
            const { search, searchParams } = new URL(request.url);
            asked.push(search);
            const page = Number(searchParams.get("page"));
            return HttpResponse.json({
                items: totalPages ? [{ id: `admin-${page}` }] : [],
                page,
                size: 100,
                totalItems: totalPages,
                totalPages,
            });
        }),
    );
    return asked;
}

describe("adminsApi.everyone", () => {
    it("reads every page, active admins only", async () => {
        const asked = serve(3);
        const admins = await adminsApi.everyone("ACTIVE");
        expect(admins.map(({ id }) => id)).toEqual([
            "admin-0",
            "admin-1",
            "admin-2",
        ]);
        expect(asked).toEqual(
            [0, 1, 2].map(page => `?status=ACTIVE&page=${page}&size=100`),
        );
    });

    it("asks for every status by name (spec 0020 AC-8)", async () => {
        const asked = serve(1);
        await adminsApi.everyone("ALL");
        expect(asked).toEqual(["?status=ALL&page=0&size=100"]);
    });

    it("asks once when there is nobody", async () => {
        const asked = serve(0);
        expect(await adminsApi.everyone("ACTIVE")).toEqual([]);
        expect(asked).toHaveLength(1);
    });
});

describe("adminsApi.invite", () => {
    it("never passes on the dev invitation link", async () => {
        server.use(
            http.post("*/sys/admins/invites", () =>
                HttpResponse.json({
                    emailSent: true,
                    devInviteLink: "https://example.com/secret",
                }),
            ),
        );
        expect(
            await adminsApi.invite({
                fullName: "Ada Obi",
                email: "ada@example.com",
                roleId: "role",
            }),
        ).toEqual({ emailSent: true });
    });
});
