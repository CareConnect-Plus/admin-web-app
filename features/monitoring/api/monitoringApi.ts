import type {
    HealthReport,
    MonitoringThresholds,
    MonitoringThresholdsInput,
} from "@/features/monitoring/types";
import { apiClient } from "@/lib/api/client";

/*
 * The Platform Health calls (spec 0024), on the platform portal only. The read
 * needs `PLATFORM_MONITORING.read` and the save, ASSUMED, `configure`.
 */
const MONITORING = "/api/v1/admin/sys/monitoring";

/** A hanging API must show as disconnected soon, not after the usual 30s. */
const HEALTH_TIMEOUT_MS = 10_000;

/** The contract lets an empty field be null or missing. Here it is null. */
const complete = (report: HealthReport): HealthReport => ({
    ...report,
    thresholds: report.thresholds ?? null,
    measuredSince: report.measuredSince ?? null,
    averageResponseMs: report.averageResponseMs ?? null,
    errorRatePercent: report.errorRatePercent ?? null,
    successPercent: report.successPercent ?? null,
    bleSync: report.bleSync
        ? { ...report.bleSync, syncPercent: report.bleSync.syncPercent ?? null }
        : null,
    database: report.database ?? null,
    series: report.series.map(point => ({
        ...point,
        averageResponseMs: point.averageResponseMs ?? null,
        errorRatePercent: point.errorRatePercent ?? null,
    })),
});

export const monitoringApi = {
    async health(signal?: AbortSignal): Promise<HealthReport> {
        const { data } = await apiClient.get<HealthReport>(MONITORING, {
            signal,
            timeout: HEALTH_TIMEOUT_MS,
        });
        return complete(data);
    },
    /** Saves all five limits. Answers with the saved ones. */
    async saveThresholds(
        input: MonitoringThresholdsInput,
    ): Promise<MonitoringThresholds> {
        const { data } = await apiClient.put<MonitoringThresholds>(
            `${MONITORING}/thresholds`,
            input,
        );
        return data;
    },
};
