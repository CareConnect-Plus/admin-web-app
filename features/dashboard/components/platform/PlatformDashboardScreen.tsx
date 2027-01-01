"use client";

import { useQuery } from "@tanstack/react-query";

import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import {
    AccessDeniedState,
    QueryErrorState,
} from "@/components/patterns/states";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { platformDashboardQueries } from "@/features/dashboard/api/platformDashboardQueries";
import { DonutChart } from "@/features/dashboard/components/DonutChart";
import { DashboardPanel } from "@/features/dashboard/components/platform/DashboardPanel";
import { ExpiryAlertsPanel } from "@/features/dashboard/components/platform/ExpiryAlertsPanel";
import { TenantOverviewPanel } from "@/features/dashboard/components/platform/TenantOverviewPanel";
import type {
    PlatformDashboard,
    TenantCounts,
} from "@/features/dashboard/types";
import { isAccessDenied } from "@/lib/api/errors";
import { formatNumber, formatPercent } from "@/lib/format";

/** The Figma sets these cards' label at 16px, with natural line heights. */
const CARD_TYPE = {
    labelClassName: "text-base leading-[normal]",
    valueClassName: "leading-[normal] normal-nums",
    hintClassName: "leading-[normal]",
};

const PANEL = "border-border bg-card rounded-xl border shadow-xs";

/**
 * The Super Admin's dashboard across every tenant: tenant counts, renewals
 * coming up, visit and shift coverage, and the tenant table (Figma nodes
 * 4604:119033 filled and 4604:118917 empty). Refreshes as often as System
 * Parameters says.
 */
export function PlatformDashboardScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Dashboard"
                description={
                    <span className="block text-base leading-[normal]">
                        Cross-tenant platform governance, tenant provisioning,
                        system health, and cross-tenant operational metrics.
                    </span>
                }
            />
            <DashboardBody />
        </div>
    );
}

function DashboardBody() {
    const query = useQuery(platformDashboardQueries.overview());

    // Access can be taken away while the page is open, so one refusal removes
    // the figures and the tenants.
    if (query.isError && isAccessDenied(query.error)) {
        return (
            <div className={PANEL}>
                <AccessDeniedState />
            </div>
        );
    }

    const failed = query.isError && !query.data;

    // The table keeps its place in both layouts, so a retry of the figures
    // never resets it.
    return (
        <>
            {failed ? (
                <section aria-label="Dashboard figures" className={PANEL}>
                    <QueryErrorState
                        error={query.error}
                        onRetry={() => void query.refetch()}
                        title="Could not load the dashboard figures"
                        className="py-8"
                    />
                </section>
            ) : (
                <TenantMetrics
                    counts={query.data?.tenants}
                    loading={query.isPending}
                />
            )}
            <div className="flex flex-col gap-6">
                {!failed && <Figures dashboard={query.data} />}
                <TenantOverviewPanel
                    refreshMinutes={query.data?.refreshMinutes}
                />
            </div>
        </>
    );
}

/** The alerts, visits and shifts. `dashboard` is undefined during the first load. */
function Figures({ dashboard }: { dashboard: PlatformDashboard | undefined }) {
    return (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
            <ExpiryAlertsPanel tenants={dashboard?.expiringSoon} />
            <div className="flex flex-col gap-6">
                <MetricGroup className="sm:grid-cols-1 lg:grid-cols-1">
                    <MetricCard
                        label="Patients with no visit today"
                        loading={dashboard === undefined}
                        value={dashboard?.patientsWithoutVisitToday ?? null}
                        hint="Scheduled today - not yet visited"
                        className="rounded-lg p-6 shadow-none"
                        labelClassName="text-base leading-[normal] font-normal"
                        valueClassName={CARD_TYPE.valueClassName}
                        hintClassName="text-base leading-[normal]"
                    />
                </MetricGroup>
                <CarerShiftsPanel dashboard={dashboard} />
            </div>
        </div>
    );
}

function TenantMetrics({
    counts,
    loading,
}: {
    counts: TenantCounts | null | undefined;
    loading: boolean;
}) {
    return (
        <MetricGroup className="lg:grid-cols-4">
            <MetricCard
                label="Total tenants"
                loading={loading}
                value={counts?.total ?? null}
                hint="All registered organizations"
                className="p-4.75 shadow-xs"
                {...CARD_TYPE}
            />
            <MetricCard
                label="Active tenants"
                loading={loading}
                value={counts?.active ?? null}
                hint="Currently using the platform"
                className="p-4.75 shadow-xs"
                {...CARD_TYPE}
            />
            <MetricCard
                label="Inactive tenants"
                loading={loading}
                value={counts?.inactive ?? null}
                hint="Not yet activated"
                className="p-4.75 shadow-xs"
                {...CARD_TYPE}
            />
            <MetricCard
                label="Suspended tenants"
                loading={loading}
                value={counts?.suspended ?? null}
                hint="Access currently restricted"
                className="p-4.75 shadow-xs"
                {...CARD_TYPE}
            />
        </MetricGroup>
    );
}

function CarerShiftsPanel({
    dashboard,
}: {
    dashboard: PlatformDashboard | undefined;
}) {
    return (
        <DashboardPanel
            title="Carers On shift vs Off shift"
            action={
                dashboard && (
                    <Badge tone="neutral" className="h-6 font-semibold">
                        {`${formatNumber(dashboard.carersOnShift + dashboard.carersOffShift)} Active Staff`}
                    </Badge>
                )
            }
        >
            {dashboard ? (
                <CarerShifts
                    onShift={dashboard.carersOnShift}
                    offShift={dashboard.carersOffShift}
                />
            ) : (
                <div aria-busy="true" className="flex items-center gap-6">
                    <span role="status" className="sr-only">
                        Loading carer shift coverage
                    </span>
                    <Skeleton className="size-40 shrink-0 rounded-full" />
                    <Skeleton className="h-16 w-full" />
                </div>
            )}
        </DashboardPanel>
    );
}

function CarerShifts({
    onShift,
    offShift,
}: {
    onShift: number;
    offShift: number;
}) {
    const total = onShift + offShift;
    const withShare = (part: number) =>
        total === 0
            ? "0 (0%)"
            : `${formatNumber(part)} (${formatPercent(part / total, 1)})`;

    return (
        <DonutChart
            label="Carer shift coverage"
            segments={[
                {
                    label: "On shift",
                    value: onShift,
                    valueText: withShare(onShift),
                    tone: "teal",
                },
                {
                    label: "Off shift",
                    value: offShift,
                    valueText: withShare(offShift),
                    tone: "track",
                },
            ]}
        />
    );
}
