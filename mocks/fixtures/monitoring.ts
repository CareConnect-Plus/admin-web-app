import type {
    HealthPoint,
    HealthReport,
    MonitoringThresholds,
} from "@/features/monitoring/types";

/*
 * STUB: what the mocked Platform Health reports (spec 0024): the last 24 hours,
 * with slow responses, too many errors and a busy database, as in Figma node
 * 4604:120868.
 */

export const MOCK_THRESHOLDS: MonitoringThresholds = {
    maxResponseMs: 300,
    minUptimePercent: 99.9,
    maxFailedJobs: 10,
    maxErrorRatePercent: 1.5,
    minBleSyncPercent: 94,
};

const POINT_MS = 5 * 60_000;
/** 24 hours of points, both ends included. */
const POINTS = 289;

/** The Figma's response line, one reading every half hour. */
const RESPONSE_MS = [
    297, 306, 310, 304, 304, 306, 308, 311, 312, 316, 311, 319, 318, 320, 324,
    323, 323, 330, 339, 346, 351, 351, 354, 351, 347, 336, 328, 328, 346, 353,
    357, 361, 372, 376, 379, 375, 370, 360, 359, 368, 365, 360, 365, 368, 373,
    381, 396, 397, 412,
];
/** The Figma's five error bars. */
const ERROR_RATES = [1.42, 2, 1.2, 1.48, 1.2];

function series(end: number): HealthPoint[] {
    return Array.from({ length: POINTS }, (_, i) => ({
        at: new Date(end - (POINTS - 1 - i) * POINT_MS).toISOString(),
        requests: 170,
        averageResponseMs: RESPONSE_MS[Math.floor(i / 6)],
        errorRatePercent: ERROR_RATES[Math.round(i / 72)],
    }));
}

export function seedHealth(): HealthReport {
    const points = series(Math.floor(Date.now() / POINT_MS) * POINT_MS);
    return {
        configured: true,
        thresholds: { ...MOCK_THRESHOLDS },
        measuredSince: points[0].at,
        requests: 49_130,
        averageResponseMs: 346.4,
        errorRatePercent: 2,
        successPercent: 99.98,
        activeAdminSessions: 1284,
        bleSync: { devices: 3842, inSync: 3781, syncPercent: 98.4 },
        database: {
            status: "BUSY",
            active: 144,
            idle: 32,
            max: 200,
            waiting: 3,
        },
        series: points,
        breaches: [{ metric: "ERROR_RATE", value: 2, threshold: 1.5 }], // ASSUMED: metric name
    };
}
