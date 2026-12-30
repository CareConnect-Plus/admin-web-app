"use client";

import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { Badge } from "@/components/ui/badge";
import { DonutChart } from "@/features/dashboard/components/DonutChart";
import { DashboardPanel } from "@/features/dashboard/components/platform/DashboardPanel";
import { ExpiryAlertsPanel } from "@/features/dashboard/components/platform/ExpiryAlertsPanel";
import { TenantOverviewPanel } from "@/features/dashboard/components/platform/TenantOverviewPanel";
import {
    PLATFORM_DASHBOARD_STUB,
    TENANT_OVERVIEW_STUB,
} from "@/features/dashboard/stubs/platformDashboard";
import type {
    PlatformDashboard,
    TenantCounts,
    TenantOverviewRow,
} from "@/features/dashboard/types";
import { formatNumber, formatPercent } from "@/lib/format";

/** The Figma sets these cards' label at 16px, with natural line heights. */
const CARD_TYPE = {
    labelClassName: "text-base leading-[normal]",
    valueClassName: "leading-[normal] normal-nums",
    hintClassName: "leading-[normal]",
};

type PlatformDashboardScreenProps = {
    dashboard?: PlatformDashboard;
    tenants?: readonly TenantOverviewRow[];
};

/**
 * The Super Admin's dashboard across every tenant: tenant counts, renewals
 * coming up, visit and shift coverage, and the tenant table. UI only (Figma
 * nodes 4604:119033 filled and 4604:118917 empty).
 */
export function PlatformDashboardScreen({
    dashboard = PLATFORM_DASHBOARD_STUB, // STUB: becomes the dashboard query
    tenants = TENANT_OVERVIEW_STUB, // STUB: becomes the tenant overview query
}: PlatformDashboardScreenProps) {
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
            <TenantMetrics counts={dashboard.tenants} />
            <div className="flex flex-col gap-6">
                <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
                    <ExpiryAlertsPanel tenants={dashboard.expiringSoon} />
                    <div className="flex flex-col gap-6">
                        <MetricGroup className="sm:grid-cols-1 lg:grid-cols-1">
                            <MetricCard
                                label="Patients with no visit today"
                                value={dashboard.patientsWithoutVisitToday}
                                hint="Scheduled today - not yet visited"
                                className="rounded-lg p-6 shadow-none"
                                labelClassName="text-base leading-[normal] font-normal"
                                valueClassName={CARD_TYPE.valueClassName}
                                hintClassName="text-base leading-[normal]"
                            />
                        </MetricGroup>
                        <CarerShiftsPanel
                            onShift={dashboard.carersOnShift}
                            offShift={dashboard.carersOffShift}
                        />
                    </div>
                </div>
                <TenantOverviewPanel rows={tenants} />
            </div>
        </div>
    );
}

function TenantMetrics({ counts }: { counts: TenantCounts }) {
    return (
        <MetricGroup className="lg:grid-cols-4">
            <MetricCard
                label="Total tenants"
                value={counts.total}
                hint="All registered organizations"
                className="p-4.75 shadow-xs"
                {...CARD_TYPE}
            />
            <MetricCard
                label="Active tenants"
                value={counts.active}
                hint="Currently using the platform"
                className="p-4.75 shadow-xs"
                {...CARD_TYPE}
            />
            <MetricCard
                label="Inactive tenants"
                value={counts.inactive}
                hint="Not yet activated"
                className="p-4.75 shadow-xs"
                {...CARD_TYPE}
            />
            <MetricCard
                label="Suspended tenants"
                value={counts.suspended}
                hint="Access currently restricted"
                className="p-4.75 shadow-xs"
                {...CARD_TYPE}
            />
        </MetricGroup>
    );
}

function CarerShiftsPanel({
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
        <DashboardPanel
            title="Carers On shift vs Off shift"
            action={
                <Badge tone="neutral" className="h-6 font-semibold">
                    {`${formatNumber(total)} Active Staff`}
                </Badge>
            }
        >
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
        </DashboardPanel>
    );
}
