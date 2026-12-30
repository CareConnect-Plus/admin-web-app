import { HealthPanel } from "@/features/monitoring/components/HealthPanel";
import { percentText } from "@/features/monitoring/lib/health";
import type { BleSync, HealthExtras } from "@/features/monitoring/types";
import { Dash } from "@/features/reports/components/ReportBits";
import { formatNumber } from "@/lib/format";

/** The BLE beacons and gateways, as totals: no device or tenant is named. */
export function BlePanel({
    ble,
    sync,
    minSyncPercent,
}: {
    ble: HealthExtras["ble"];
    sync: BleSync | null;
    minSyncPercent: number;
}) {
    const syncPercent = sync?.syncPercent ?? null;
    const figures = [
        {
            label: "Sync success",
            value: syncPercent === null ? null : percentText(syncPercent),
        },
        {
            label: "Avg latency",
            value: `${formatNumber(ble.averageLatencySeconds)}s`,
        },
        {
            label: "Active devices",
            value: sync === null ? null : formatNumber(sync.devices),
        },
    ];

    return (
        <HealthPanel
            title="BLE device overall health"
            figure={percentText(ble.healthPercent)}
            status={
                syncPercent === null
                    ? undefined
                    : syncPercent < minSyncPercent
                      ? { tone: "danger", label: "Critical" }
                      : { tone: "success", label: "Healthy" }
            }
            description="Aggregate telemetry across field beacons & sync gateways"
        >
            <dl className="grid grid-cols-3 gap-4 leading-[normal]">
                {figures.map(({ label, value }) => (
                    <div
                        key={label}
                        className="bg-muted flex flex-col gap-2 rounded-xl p-4 shadow-xs"
                    >
                        <dt className="text-muted-foreground font-medium">
                            {label}
                        </dt>
                        <dd className="text-foreground text-xl leading-[normal] font-bold">
                            {value ?? <Dash />}
                        </dd>
                    </div>
                ))}
            </dl>
            <div className="flex flex-col gap-2 text-sm leading-[normal]">
                <h3 className="text-foreground font-semibold">
                    Aggregate Failure Reasons (24h)
                </h3>
                {ble.failures.length === 0 ? (
                    <p className="text-muted-foreground">No failures</p>
                ) : (
                    <dl className="flex flex-col gap-2">
                        {ble.failures.map(({ reason, events }) => (
                            <div
                                key={reason}
                                className="flex justify-between gap-4"
                            >
                                <dt className="text-muted-foreground">
                                    {reason}
                                </dt>
                                <dd className="text-foreground font-medium whitespace-nowrap">
                                    {formatNumber(events)}{" "}
                                    {events === 1 ? "event" : "events"}
                                </dd>
                            </div>
                        ))}
                    </dl>
                )}
            </div>
        </HealthPanel>
    );
}
