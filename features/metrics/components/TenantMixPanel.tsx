import { EmptyState } from "@/components/patterns/states";
import { DashboardPanel } from "@/features/dashboard/components/platform/DashboardPanel";
import { ChartUpSolidIcon } from "@/features/metrics/icons";
import type { TenantMix } from "@/features/metrics/types";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export const MIX_ROWS = [
    { key: "active", label: "Active", fill: "bg-meter-success" },
    { key: "newlyAdded", label: "Newly added", fill: "bg-brand-accent" },
    { key: "suspended", label: "Suspended", fill: "bg-meter-warning" },
    { key: "deactivated", label: "Deactivated", fill: "bg-meter-danger" },
] as const satisfies readonly {
    key: keyof TenantMix;
    label: string;
    fill: string;
}[];

/** How many organizations are in each state, as a share of all of them. */
export function TenantMixPanel({ mix }: { mix: TenantMix | null }) {
    // Newly added organizations are already in one of the other three.
    const total = mix ? mix.active + mix.suspended + mix.deactivated : 0;

    return (
        <DashboardPanel
            title="Tenant Growth & Mix"
            description="Organization status breakdown for period"
        >
            {!mix || total === 0 ? (
                <EmptyState
                    size="panel"
                    icon={ChartUpSolidIcon}
                    title="Not enough tenant data yet"
                    text="Tenant growth insights will appear here as more organisations join the CareConnect platform."
                    className="min-h-58.25 px-0"
                />
            ) : (
                <dl className="flex flex-col gap-5">
                    {MIX_ROWS.map(({ key, label, fill }) => (
                        <div
                            key={key}
                            className="flex flex-wrap justify-between gap-y-2 text-sm leading-4.75"
                        >
                            <dt className="text-foreground font-medium">
                                {label}
                            </dt>
                            <dd className="text-foreground font-semibold">
                                {formatNumber(mix[key])}{" "}
                                {mix[key] === 1 ? "org" : "orgs"}
                            </dd>
                            <div
                                aria-hidden="true"
                                className="bg-pressed h-3 w-full overflow-hidden rounded-full"
                            >
                                {mix[key] > 0 && (
                                    <div
                                        // A tiny share still shows as a dot.
                                        className={cn(
                                            "h-full min-w-3.5 rounded-full",
                                            fill,
                                        )}
                                        style={{
                                            width: `${Math.min(1, mix[key] / total) * 100}%`,
                                        }}
                                    />
                                )}
                            </div>
                        </div>
                    ))}
                </dl>
            )}
        </DashboardPanel>
    );
}
