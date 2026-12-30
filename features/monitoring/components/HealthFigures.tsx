import {
    changeText,
    msText,
    percentText,
} from "@/features/monitoring/lib/health";
import type { PlatformHealth } from "@/features/monitoring/types";
import { Dash } from "@/features/reports/components/ReportBits";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

type Figure = {
    label: string;
    value: string | null;
    change: number;
    unit: "%" | "ms";
};

const figuresOf = (health: PlatformHealth): Figure[] => {
    const { lastHour, successPercent, averageResponseMs, bleSync } = health;
    const syncPercent = bleSync?.syncPercent ?? null;

    return [
        {
            label: "API uptime & Latency",
            value: successPercent === null ? null : percentText(successPercent),
            change: lastHour.uptimePoints,
            unit: "%",
        },
        {
            label: "Avg response time",
            value:
                averageResponseMs === null ? null : msText(averageResponseMs),
            change: lastHour.responseMs,
            unit: "ms",
        },
        {
            label: "BLE device sync rate",
            value: syncPercent === null ? null : percentText(syncPercent),
            change: lastHour.bleSyncPoints,
            unit: "%",
        },
        {
            label: "Active user sessions",
            value: formatNumber(health.activeAdminSessions),
            change: lastHour.sessionsPercent,
            unit: "%",
        },
    ];
};

/** The four headline figures. As in the Figma, a rise is green and a fall amber. */
export function HealthFigures({ health }: { health: PlatformHealth }) {
    return (
        <dl className="grid grid-cols-2 gap-6 xl:grid-cols-4">
            {figuresOf(health).map(({ label, value, change, unit }) => (
                <div
                    key={label}
                    className="border-border bg-card text-muted-foreground flex flex-col gap-2 rounded-lg border p-4.75 leading-[normal]"
                >
                    <dt className="text-base leading-[normal]">{label}</dt>
                    <dd className="text-foreground text-[2rem] leading-[normal] font-bold">
                        {value ?? <Dash />}
                    </dd>
                    <dd className="flex flex-wrap gap-x-2 text-sm leading-[normal]">
                        <span
                            className={cn(
                                "font-medium",
                                change > 0 && "text-success",
                                change < 0 && "text-warning",
                            )}
                        >
                            {changeText(change, unit)}
                        </span>
                        vs. last hour
                    </dd>
                </div>
            ))}
        </dl>
    );
}
