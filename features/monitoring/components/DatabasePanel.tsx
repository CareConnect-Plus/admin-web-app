import { HealthPanel } from "@/features/monitoring/components/HealthPanel";
import type { DatabasePool } from "@/features/monitoring/types";
import { Dash } from "@/features/reports/components/ReportBits";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUS = {
    HEALTHY: { tone: "success", label: "Healthy" },
    BUSY: { tone: "danger", label: "Critical" },
} as const;

/** How full the database's connection pool is. The server judges it. */
export function DatabasePanel({ pool }: { pool: DatabasePool | null }) {
    const used = pool ? pool.active + pool.idle : 0;
    const share = pool && pool.max > 0 ? Math.min(1, used / pool.max) : null;
    const counts = [
        { label: "Active", value: pool?.active },
        { label: "Idle", value: pool?.idle },
        { label: "Waiting", value: pool?.waiting },
    ];

    return (
        <HealthPanel
            title="Database connection health"
            figure={share === null ? <Dash /> : `${Math.round(share * 100)}%`}
            status={pool ? STATUS[pool.status] : undefined}
            description="How full the connection pool is"
            className="gap-6"
        >
            <div className="text-foreground flex flex-col gap-3 text-sm leading-4.5 font-medium">
                <p className="flex flex-wrap justify-between gap-x-4">
                    <span>Connections in use</span>
                    <span className="font-semibold">
                        {pool ? (
                            `${formatNumber(used)} / ${formatNumber(pool.max)}`
                        ) : (
                            <Dash />
                        )}
                    </span>
                </p>
                <div
                    aria-hidden="true"
                    className="bg-pressed h-3 w-full overflow-hidden rounded-full"
                >
                    {share !== null && used > 0 && (
                        <div
                            // A tiny share still shows as a dot.
                            className={cn(
                                "h-full min-w-3 rounded-full",
                                pool?.status === "BUSY"
                                    ? "bg-meter-danger"
                                    : "bg-meter-success",
                            )}
                            style={{ width: `${share * 100}%` }}
                        />
                    )}
                </div>
                <dl className="flex flex-wrap justify-between gap-x-4">
                    {counts.map(({ label, value }) => (
                        <div key={label} className="flex gap-1">
                            <dt>{label}:</dt>
                            <dd className="font-bold">
                                {value === undefined ? (
                                    <Dash />
                                ) : (
                                    formatNumber(value)
                                )}
                            </dd>
                        </div>
                    ))}
                </dl>
            </div>
        </HealthPanel>
    );
}
