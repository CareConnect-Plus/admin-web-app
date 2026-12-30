import { HealthPanel } from "@/features/monitoring/components/HealthPanel";
import { percentText } from "@/features/monitoring/lib/health";
import type { DatabaseNode, DatabasePool } from "@/features/monitoring/types";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUS = {
    HEALTHY: { tone: "success", label: "Healthy" },
    BUSY: { tone: "danger", label: "Critical" },
} as const;

/** Teal for a replica; the primary shows whether it is under strain. */
const fillOf = ({ role, pool }: DatabaseNode) => {
    if (pool.status === "BUSY") return "bg-meter-danger";
    return role === "primary" ? "bg-meter-success" : "bg-chart-2";
};

function DatabaseRow({ node }: { node: DatabaseNode }) {
    const { active, idle, max } = node.pool;
    const used = active + idle;
    const share = max > 0 ? Math.min(1, used / max) : 0;

    return (
        <li className="text-foreground flex flex-col gap-3 text-sm leading-4.5 font-medium">
            <p className="flex flex-wrap justify-between gap-x-4">
                <span>{node.name}</span>
                <span className="font-semibold">
                    {Math.round(share * 100)}% ({formatNumber(used)} /{" "}
                    {formatNumber(max)})
                </span>
            </p>
            <div
                aria-hidden="true"
                className="bg-pressed h-3 w-full overflow-hidden rounded-full"
            >
                {used > 0 && (
                    <div
                        // A tiny share still shows as a dot.
                        className={cn(
                            "h-full min-w-3 rounded-full",
                            fillOf(node),
                        )}
                        style={{ width: `${share * 100}%` }}
                    />
                )}
            </div>
            <dl className="flex flex-wrap justify-between gap-x-4 [&_dd]:font-bold [&>div]:flex [&>div]:gap-1">
                <div>
                    <dt>Active:</dt>
                    <dd>{formatNumber(active)}</dd>
                </div>
                <div>
                    <dt>Idle:</dt>
                    <dd>{formatNumber(idle)}</dd>
                </div>
                <div>
                    <dt>{node.timing.label}:</dt>
                    <dd>{node.timing.value}</dd>
                </div>
            </dl>
        </li>
    );
}

/** How full each database's connection pool is. */
export function DatabasePanel({
    usePercent,
    databases,
}: {
    usePercent: number;
    databases: readonly DatabaseNode[];
}) {
    const status: DatabasePool["status"] = databases.some(
        node => node.pool.status === "BUSY",
    )
        ? "BUSY"
        : "HEALTHY";

    return (
        <HealthPanel
            title="Database connection health"
            figure={percentText(usePercent)}
            status={STATUS[status]}
            description="Connection pool utilization, query latency & replication lag"
            className="gap-6"
        >
            <ul className="flex flex-col gap-7">
                {databases.map(node => (
                    <DatabaseRow key={node.id} node={node} />
                ))}
            </ul>
        </HealthPanel>
    );
}
