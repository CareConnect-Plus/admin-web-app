import { afterEach, describe, expect, it, vi } from "vitest";

import { metricsApi } from "@/features/metrics/api/metricsApi";
import { apiClient } from "@/lib/api/client";

// covers: spec 0023 AC-8 (the export waits up to 2 minutes, as a file)

afterEach(() => vi.restoreAllMocks());

describe("metricsApi", () => {
    it("asks for the file with a longer wait, for the same days", async () => {
        const get = vi
            .spyOn(apiClient, "get")
            .mockResolvedValue({ data: new Blob(["x"]) });
        const window = { from: "2026-12-01", to: "2026-12-30" };
        await metricsApi.exportReport(window);

        expect(get).toHaveBeenCalledWith(
            "/api/v1/admin/sys/metrics/export",
            expect.objectContaining({
                params: window,
                responseType: "blob",
                timeout: 120_000,
            }),
        );
    });
});
