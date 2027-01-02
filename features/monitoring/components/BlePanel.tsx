import { HealthPanel } from "@/features/monitoring/components/HealthPanel";
import { percentText } from "@/features/monitoring/lib/health";
import type { BleSync } from "@/features/monitoring/types";
import { Dash } from "@/features/reports/components/ReportBits";
import { formatNumber } from "@/lib/format";

/** The BLE beacons and gateways, as totals: no device or tenant is named. */
export function BlePanel({
    sync,
    minSyncPercent,
}: {
    sync: BleSync | null;
    minSyncPercent: number;
}) {
    const syncPercent = sync?.syncPercent ?? null;
    const figures = [
        { label: "Devices", value: sync?.devices },
        { label: "In sync", value: sync?.inSync },
        { label: "Out of sync", value: sync && sync.devices - sync.inSync },
    ];

    return (
        <HealthPanel
            title="BLE device sync"
            figure={syncPercent === null ? <Dash /> : percentText(syncPercent)}
            status={
                syncPercent === null
                    ? undefined
                    : syncPercent < minSyncPercent
                      ? { tone: "danger", label: "Critical" }
                      : { tone: "success", label: "Healthy" }
            }
            description="Totals across field beacons and sync gateways"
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
                            {value == null ? <Dash /> : formatNumber(value)}
                        </dd>
                    </div>
                ))}
            </dl>
        </HealthPanel>
    );
}
