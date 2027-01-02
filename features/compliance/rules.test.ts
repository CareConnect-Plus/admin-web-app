import { describe, expect, it } from "vitest";

import { downloadLabel } from "./complianceLabels";
import { latestReportEnd, reportFileName } from "./rules";
import type { ReportRun } from "./types";

// covers: spec 0013 AC-10 (the 2 year limit), AC-11 and AC-12 (file and button names)

const run: ReportRun = {
    id: "r1",
    scopes: [],
    generatedAt: "2026-12-11T15:05:00Z",
    generatedByName: null,
    periodStart: "2026-11-01",
    periodEnd: "2026-12-11",
    format: "PDF",
};

describe("latestReportEnd", () => {
    it.each([
        ["2024-12-11", "2026-12-11"],
        ["2024-02-29", "2026-02-28"],
    ])("from %s allows up to %s", (from, to) =>
        expect(latestReportEnd(from)).toBe(to),
    );
});

describe("reportFileName", () => {
    it("names the period, and ends by the format", () => {
        expect(reportFileName(run, "")).toBe(
            "ndpr-report-2026-11-01-to-2026-12-11.pdf",
        );
        expect(
            reportFileName({ ...run, format: "CSV" }, "application/pdf"),
        ).toMatch(/\.csv$/);
    });
    it("leaves out a missing period, and asks the file for its type", () => {
        const bare = { ...run, periodEnd: null, format: null };
        expect(reportFileName(bare, "application/pdf")).toBe("ndpr-report.pdf");
        expect(reportFileName(bare, "text/csv")).toBe("ndpr-report.csv");
    });
});

describe("downloadLabel", () => {
    it("names the format, period and time, without what is missing", () => {
        expect(downloadLabel(run)).toBe(
            "Download PDF report, 1 Nov 2026 to 11 Dec 2026, generated 11 Dec 2026, 16:05",
        );
        expect(
            downloadLabel({
                ...run,
                format: null,
                periodStart: null,
                periodEnd: null,
                generatedAt: null,
            }),
        ).toBe("Download report");
    });
});
