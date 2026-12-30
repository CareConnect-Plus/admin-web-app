import type {
    HealthPoint,
    MonitoringThresholds,
    PlatformHealth,
} from "@/features/monitoring/types";

/*
 * STUB: this whole file stands in for `GET /admin/sys/monitoring` and
 * `PUT /admin/sys/monitoring/thresholds`. The figures are the Figma's (nodes
 * 4604:121128 and 4604:120868). Delete it when the endpoints are wired.
 */

/** STUB: the Figma's filled in form. */
export const THRESHOLDS_STUB: MonitoringThresholds = {
    maxResponseMs: 300,
    minUptimePercent: 99.9,
    maxFailedJobs: 10,
    maxErrorRatePercent: 1.5,
    minBleSyncPercent: 94,
}; // STUB:

/** STUB: midnight in Lagos, so the charts run 12AM to 12AM as drawn. */
const DAY_START = Date.parse("2026-12-28T23:00:00Z"); // STUB:
const HALF_HOUR = 30 * 60 * 1000; // STUB:

/** STUB: the Figma's response line, read every half hour. */
const RESPONSE_MS = [
    200, 209, 213, 207, 207, 209, 211, 214, 215, 219, 214, 222, 221, 223, 227,
    226, 226, 233, 242, 249, 254, 254, 257, 254, 250, 239, 231, 231, 249, 256,
    260, 264, 275, 279, 282, 278, 273, 263, 262, 271, 268, 263, 268, 271, 276,
    284, 299, 300, 315,
]; // STUB:

/** STUB: `slower` lifts the whole line; `errors` holds the five bars. */
const seriesOf = (slower: number, errors: readonly number[]): HealthPoint[] =>
    RESPONSE_MS.map((ms, i) => ({
        at: new Date(DAY_START + i * HALF_HOUR).toISOString(),
        requests: 1000,
        averageResponseMs: ms + slower,
        errorRatePercent: errors[Math.round(i / 12)],
    })); // STUB:

/** STUB: every figure inside its limit, Figma node 4604:121128. */
export const HEALTHY_STUB: PlatformHealth = {
    configured: true,
    thresholds: THRESHOLDS_STUB,
    measuredSince: new Date(DAY_START).toISOString(),
    requests: 49_000,
    averageResponseMs: 185,
    errorRatePercent: 1.5,
    // The healthy frame draws 68%, which would be past the 99.9% limit.
    successPercent: 99.98,
    activeAdminSessions: 1284,
    bleSync: { devices: 3842, inSync: 3781, syncPercent: 98.4 },
    database: { status: "HEALTHY", active: 64, idle: 32, max: 200, waiting: 0 },
    series: seriesOf(0, [1.42, 1.5, 1.2, 1.48, 1.2]),
    breaches: [],
    lastHour: {
        uptimePoints: 0.01,
        responseMs: -12,
        bleSyncPoints: 0.3,
        sessionsPercent: 5,
    },
    p95ResponseMs: 300,
    databaseUsePercent: 69,
    databases: [
        {
            id: "primary",
            name: "Primary DB (Writer)",
            role: "primary",
            pool: {
                status: "HEALTHY",
                active: 64,
                idle: 32,
                max: 200,
                waiting: 0,
            },
            timing: { label: "Query avg", value: "11ms" },
        },
        {
            id: "replica",
            name: "Read Replica (eu-west-2)",
            role: "replica",
            pool: {
                status: "HEALTHY",
                active: 41,
                idle: 21,
                max: 200,
                waiting: 0,
            },
            timing: { label: "Repl. lag", value: "0.3s" },
        },
    ],
    ble: {
        healthPercent: 97.4,
        averageLatencySeconds: 1.8,
        failures: [
            { reason: "Handshake timeout", events: 38 },
            { reason: "Packet checksum mismatch", events: 17 },
            { reason: "Gateway retry exhausted", events: 6 },
        ],
    },
    queues: [
        {
            id: "notifications",
            name: "Notifications",
            pending: 14,
            processing: 6,
            completed: 48_120,
            failed: 0,
        },
        {
            id: "ble-sync",
            name: "BLE Sync Worker",
            pending: 40,
            processing: 12,
            completed: 92_418,
            failed: 0,
        },
        {
            id: "billing",
            name: "Billing Reconciliation",
            pending: 3,
            processing: 1,
            completed: 1294,
            failed: 0,
        },
        {
            id: "reports",
            name: "Report Exports",
            pending: 5,
            processing: 2,
            completed: 864,
            failed: 0,
        },
    ],
}; // STUB:

/**
 * STUB: 176 of 200 connections in use. The Figma keeps 64 active and 32 idle
 * from its healthy frame, which add up to 96, so active is 144 here.
 */
const BUSY_POOL = {
    status: "BUSY",
    active: 144,
    idle: 32,
    max: 200,
    waiting: 0,
} as const; // STUB:

/** STUB: slow responses, errors, a full pool and failed jobs, node 4604:120868. */
export const CRITICAL_STUB: PlatformHealth = {
    ...HEALTHY_STUB,
    errorRatePercent: 2,
    database: BUSY_POOL,
    databaseUsePercent: 98,
    series: seriesOf(97, [1.42, 2, 1.2, 1.48, 1.2]),
    breaches: [
        { metric: "ERROR_RATE", value: 2, threshold: 1.5 },
        { metric: "FAILED_JOBS", value: 14, threshold: 10 },
    ],
    databases: HEALTHY_STUB.databases.map(node =>
        node.role === "primary" ? { ...node, pool: BUSY_POOL } : node,
    ),
    queues: HEALTHY_STUB.queues.map(queue =>
        queue.id === "ble-sync" ? { ...queue, failed: 14 } : queue,
    ),
}; // STUB:

/** STUB: before anyone saves limits, Figma node 4604:121388. */
export const NOT_SET_UP_STUB: PlatformHealth = {
    ...HEALTHY_STUB,
    configured: false,
    thresholds: null,
}; // STUB:
