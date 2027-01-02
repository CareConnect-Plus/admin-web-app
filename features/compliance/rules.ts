import { addYears, format, parseISO } from "date-fns";

import type { ReportRun } from "@/features/compliance/types";

/* The compliance rules the app keeps itself (spec 0013). */

export const PAGE_SIZE = 10;
/** The API's own limit on a report's period. */
export const REPORT_MAX_YEARS = 2;

/** The last day a report from this day may run to: 2024-02-29 gives 2026-02-28. */
export const latestReportEnd = (from: string) =>
    format(addYears(parseISO(from), REPORT_MAX_YEARS), "yyyy-MM-dd");

/** Dates only, never a person. The type received settles an unknown format. */
export function reportFileName(
    { format, periodStart, periodEnd }: ReportRun,
    fileType: string,
) {
    const name =
        periodStart && periodEnd
            ? `ndpr-report-${periodStart}-to-${periodEnd}`
            : "ndpr-report";
    const isPdf =
        format === "PDF" || (format !== "CSV" && fileType.includes("pdf"));
    return `${name}.${isPdf ? "pdf" : "csv"}`;
}
