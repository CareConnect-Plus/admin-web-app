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
