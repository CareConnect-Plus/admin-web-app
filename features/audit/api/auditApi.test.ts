import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api/client";
import { MOCK_AUDIT_LOG } from "@/mocks/fixtures/audit";
import { server } from "@/mocks/node";

import { auditApi } from "./auditApi";

// covers: spec 0020 AC-4 (fields the API leaves out), AC-6 (the export waits up
// to 2 minutes, as a file)

const FILTERS = {
    event: "PLAN_UPDATED",
    actor: null,
    entity: "",
    period: null,
    range: null,
};
const { id, reference, at, event } = MOCK_AUDIT_LOG[0].event;
const BARE = { id, reference, at, event };
const EMPTY = {
    ...BARE,
    entity: null,
    entityId: null,
    entityName: null,
    actorId: null,
    actorName: null,
    actorRole: null,
    ipAddress: null,
};

afterEach(() => vi.restoreAllMocks());

describe("auditApi", () => {
    it("reads a field the list leaves out as null", async () => {
        server.use(
            http.get("*/sys/audit-logs", () =>
                HttpResponse.json({
                    items: [BARE],
                    page: 0,
                    size: 6,
                    totalItems: 1,
                    totalPages: 1,
                }),
            ),
        );
        const page = await auditApi.list({
            filters: FILTERS,
            search: "",
            page: 0,
            size: 6,
        });
        expect(page.items).toEqual([EMPTY]);
        expect(page.totalPages).toBe(1);
    });

    it("reads a field the record leaves out as null", async () => {
        server.use(
            http.get("*/sys/audit-logs/:id", () =>
                HttpResponse.json({
                    event: BARE,
                    changes: [{ changed: true }],
                }),
            ),
        );
        expect(await auditApi.record(id)).toEqual({
            event: EMPTY,
            sessionId: null,
            userAgent: null,
            note: null,
            changes: [
                { field: null, before: null, after: null, changed: true },
            ],
        });
    });

    it("asks for the file with a longer wait, for the same view", async () => {
        const get = vi
            .spyOn(apiClient, "get")
            .mockResolvedValue({ data: new Blob(["x"]) });
        await auditApi.exportLog({ filters: FILTERS, search: "max" });

        expect(get).toHaveBeenCalledWith(
            "/api/v1/admin/sys/audit-logs/export",
            expect.objectContaining({
                params: { event: "PLAN_UPDATED", search: "max" },
                responseType: "blob",
                timeout: 120_000,
            }),
        );
    });
});
