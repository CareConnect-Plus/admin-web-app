import type { Domain, Input, Schema } from "@/lib/api/types";

/** The five limits an admin sets for the platform (spec 0024). */
export type MonitoringThresholds = Domain<Schema<"MonitoringThresholds">>;
export type MonitoringThresholdsInput = Input<Schema<"MonitoringThresholds">>;

/** How many BLE devices are in sync. */
export type BleSync = Domain<Schema<"Ble">, "syncPercent">;

/** The API's own database connections. */
export type DatabasePool = Domain<Schema<"Pool">>;

/** Response time and errors at one moment. */
export type HealthPoint = Domain<
    Schema<"MonitoringPoint">,
    "averageResponseMs" | "errorRatePercent"
>;

/** A limit the platform is past. */
export type HealthBreach = Domain<
    Schema<"Breach">,
    "metric" | "value" | "threshold"
>;

/** What `GET /admin/sys/monitoring` returns. */
export type HealthReport = Domain<
    Schema<"Health">,
    | "measuredSince"
    | "averageResponseMs"
    | "errorRatePercent"
    | "successPercent",
    {
        thresholds: MonitoringThresholds | null;
        bleSync: BleSync | null;
        database: DatabasePool | null;
        series: HealthPoint[];
        breaches: HealthBreach[];
    }
>;

/** One database and its connection pool, as the Figma draws it. */
export type DatabaseNode = {
    id: string;
    name: string;
    role: "primary" | "replica";
    pool: DatabasePool;
    /** "Query avg" and "11ms", or "Repl. lag" and "0.3s". */
    timing: { label: string; value: string };
};

/** One background job queue. */
export type JobQueue = {
    id: string;
    name: string;
    pending: number;
    processing: number;
    completed: number;
    failed: number;
};

/**
 * ASSUMED: the Figma shows these, and the contract has no field for any of
 * them yet. They need the backend before the screen can be wired.
 */
export type HealthExtras = {
    /** How each headline figure moved since an hour ago. */
    lastHour: {
        uptimePoints: number;
        responseMs: number;
        bleSyncPoints: number;
        sessionsPercent: number;
    };
    /** 95% of requests were answered within this time. */
    p95ResponseMs: number;
    /** Overall connection use, across every database. */
    databaseUsePercent: number;
    databases: DatabaseNode[];
    ble: {
        healthPercent: number;
        averageLatencySeconds: number;
        failures: { reason: string; events: number }[];
    };
    queues: JobQueue[];
};

/** Everything the Platform Health page shows. */
export type PlatformHealth = HealthReport & HealthExtras;
