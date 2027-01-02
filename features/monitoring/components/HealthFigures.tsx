import { msText, percentText } from "@/features/monitoring/lib/health";
import type {
    HealthReport,
    MonitoringThresholds,
} from "@/features/monitoring/types";
import { Dash } from "@/features/reports/components/ReportBits";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

type Figure = {
    label: string;
    value: string | null;
    /** What is wrong, or null within the limit. A figure at its limit is fine. */
    breach: string | null;
};

const below = (value: number | null, limit: number) =>
    value !== null && value < limit
        ? `Below the ${percentText(limit)} limit`
        : null;

const figuresOf = (
    health: HealthReport,
    limits: MonitoringThresholds,
): Figure[] => {
    const { successPercent, averageResponseMs } = health;
    const syncPercent = health.bleSync?.syncPercent ?? null;

    return [
        {
            // Not uptime: it cannot fall while nothing answers (spec 0024).
            label: "API success rate",
            value: successPercent === null ? null : percentText(successPercent),
            breach: below(successPercent, limits.minUptimePercent),
        },
        {
            label: "Avg response time",
            value:
                averageResponseMs === null ? null : msText(averageResponseMs),
            breach:
                averageResponseMs !== null &&
                averageResponseMs > limits.maxResponseMs
                    ? `Above the ${msText(limits.maxResponseMs)} limit`
                    : null,
        },
        {
            label: "BLE device sync rate",
            value: syncPercent === null ? null : percentText(syncPercent),
            breach: below(syncPercent, limits.minBleSyncPercent),
        },
        {
            label: "Active admin sessions",
            value: formatNumber(health.activeAdminSessions),
            breach: null,
        },
    ];
};

/** The four headline figures, in danger text past their limit. */
export function HealthFigures({
    health,
    limits,
}: {
    health: HealthReport;
    limits: MonitoringThresholds;
}) {
    return (
        <dl className="grid grid-cols-2 gap-6 xl:grid-cols-4">
            {figuresOf(health, limits).map(({ label, value, breach }) => (
                <div
                    key={label}
                    className="border-border bg-card flex flex-col gap-2 rounded-lg border p-4.75 leading-[normal]"
                >
                    <dt className="text-muted-foreground text-base leading-[normal]">
                        {label}
                    </dt>
                    <dd
                        className={cn(
                            "text-foreground text-[2rem] leading-[normal] font-bold",
                            breach && "text-danger",
                        )}
                    >
                        {value ?? <Dash />}
                    </dd>
                    {breach && (
                        <dd className="text-danger text-sm leading-[normal] font-medium">
                            {breach}
                        </dd>
                    )}
                </div>
            ))}
        </dl>
    );
}
