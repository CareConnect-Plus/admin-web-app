import { describe, expect, it } from "vitest";

import { daysAgo, lastDays } from "@/features/reports/lib/period";
import {
    missedVisitsReport,
    visitSummaryReport,
    incidentSummaryReport,
} from "@/features/reports/stubs/operational";
import {
    LOW_RATING_BELOW,
    satisfactionReport,
} from "@/features/reports/stubs/satisfaction";

// covers: spec 0014 (cards, chart and table agree; a range with no data is empty)

describe("satisfactionReport", () => {
    const report = satisfactionReport(lastDays(30));

    it("derives every figure from the same rated visits", () => {
        const rated = report.carers.reduce((sum, row) => sum + row.rated, 0);
        const low = report.carers.reduce((sum, row) => sum + row.lowRated, 0);
        expect(rated).toBe(report.rated);
        expect(low).toBe(report.lowRated);
        expect(report.series).toHaveLength(30);
        expect(report.series.reduce((sum, point) => sum + point.count, 0)).toBe(
            report.rated,
        );
    });

    it("keeps averages between 1 and 5 and leaves an unrated carer out", () => {
        expect(report.average).toBeGreaterThanOrEqual(1);
        expect(report.average).toBeLessThanOrEqual(5);
        const esther = report.carers.find(r => r.carer.name === "Esther Taiwo");
        expect(esther).toMatchObject({ average: null, rated: 0, lowRated: 0 });
    });

    it("links View visit only for a carer with a low rated visit", () => {
        for (const row of report.carers) {
            expect(row.latestLowVisitId !== null).toBe(row.lowRated > 0);
        }
        expect(LOW_RATING_BELOW).toBe(3);
    });

    it("is empty for a range older than the stub history", () => {
        const old = satisfactionReport({
            from: daysAgo(400),
            to: daysAgo(380),
        });
        expect(old).toMatchObject({
            average: null,
            change: null,
            rated: 0,
            carers: [],
        });
    });

    it("gives the same day the same visits on every call", () => {
        expect(satisfactionReport(lastDays(7))).toEqual(
            satisfactionReport(lastDays(7)),
        );
    });
});

describe("operational reports", () => {
    it("logs exactly the visit summary's missed visits", () => {
        for (const period of ["weekly", "monthly", "quarterly"] as const) {
            expect(missedVisitsReport(period).total).toBe(
                visitSummaryReport(period).missed,
            );
        }
    });

    it("keeps only the period's rows, so a week has no missed visits", () => {
        expect(missedVisitsReport("weekly").rows).toEqual([]);
        expect(visitSummaryReport("monthly").scheduled).toBeGreaterThan(
            visitSummaryReport("weekly").scheduled,
        );
    });

    it("counts incidents by severity and investigation", () => {
        const report = incidentSummaryReport("monthly");
        expect(report.total).toBe(4);
        expect(report.severe).toBe(1);
        expect(report.open + report.closed).toBe(report.total);
    });
});
