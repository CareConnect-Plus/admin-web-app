import type { Metric, OperationalMetrics } from "@/features/metrics/types";
import type { DateWindow } from "@/features/reports/lib/period";
import { apiClient } from "@/lib/api/client";

/*
 * The Operational Metrics calls (spec 0023), on the platform portal only. Both
 * need `PLATFORM_MONITORING.read`; for the export that is ASSUMED.
 */
const METRICS = "/api/v1/admin/sys/metrics";

/** A long range takes the server longer than the usual 30 seconds. */
const EXPORT_TIMEOUT_MS = 120_000;

const figure = (metric?: Metric | null): Metric | null =>
    metric
        ? {
              value: metric.value ?? null,
              previous: metric.previous ?? null,
              changePercent: metric.changePercent ?? null,
          }
        : null;

/** The contract lets an empty field be null or missing. Here it is null. */
const complete = (report: OperationalMetrics): OperationalMetrics => ({
    ...report,
    activePatients: figure(report.activePatients),
    activeCarers: figure(report.activeCarers),
    visitsCompleted: figure(report.visitsCompleted),
    newTenants: figure(report.newTenants),
    averageVisitsPerTenant: figure(report.averageVisitsPerTenant),
    activeUsers: figure(report.activeUsers),
    tenantMix: report.tenantMix ?? null,
});

export const metricsApi = {
    async report(
        { from, to }: DateWindow,
        signal?: AbortSignal,
    ): Promise<OperationalMetrics> {
        const { data } = await apiClient.get<OperationalMetrics>(METRICS, {
            params: { from, to },
            signal,
        });
        return complete(data);
    },
    /** The server's own file for the same days. */
    async exportReport({ from, to }: DateWindow): Promise<Blob> {
        const { data } = await apiClient.get<Blob>(`${METRICS}/export`, {
            params: { from, to },
            responseType: "blob",
            timeout: EXPORT_TIMEOUT_MS,
            headers: { Accept: "text/csv, */*" },
        });
        return data;
    },
};
