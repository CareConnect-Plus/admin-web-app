"use client";

import {
    DetailGrid,
    MetricCard,
    MetricGroup,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Badge } from "@/components/ui/badge";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { ActiveVisitsCard } from "@/features/dashboard/components/ActiveVisitsCard";
import { DonutChart } from "@/features/dashboard/components/DonutChart";
import { DASHBOARD_OVERVIEW_STUB } from "@/features/dashboard/stub";
import { formatDate, formatNumber, formatPercent } from "@/lib/format";
import { useAppSelector } from "@/redux/hook";

/**
 * The Operational Dashboard at "/": headline figures, visit cap usage, carer
 * shift coverage and the live visit table. UI only for now: every figure comes
 * from `features/dashboard/stub.ts` until the endpoints exist.
 */
export function DashboardScreen() {
    const user = useAppSelector(selectUser);
    const overview = DASHBOARD_OVERVIEW_STUB; // STUB: becomes a dashboard query

    const { visitCap, carers } = overview;
    const remaining = Math.max(visitCap.limit - visitCap.used, 0);
    const totalCarers = carers.onShift + carers.offShift;
    const share = (part: number) =>
        totalCarers === 0 ? 0 : part / totalCarers;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Operational Dashboard"
                description="Real time care delivery oversight across active visits, shift coverage, incidents, and subscription visit capacity."
            />

            <MetricGroup className="lg:grid-cols-4">
                <MetricCard
                    label="Active visits"
                    value={overview.activeVisits}
                />
                <MetricCard
                    label="Visits completed"
                    value={overview.visitsCompleted}
                />
                <MetricCard
                    label="Scheduled vs Actual"
                    value={overview.actualVisits}
                    total={overview.scheduledVisits}
                />
                <MetricCard
                    label="Incidents raised"
                    value={overview.incidentsRaised}
                />
            </MetricGroup>

            <div className="flex flex-col gap-6">
                <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
                    <SectionCard
                        title="Subscription Visit Cap Utilization"
                        description={`Current monthly billing cycle visit quota consumption${user ? ` for ${user.organisationName}` : ""}.`}
                        className="h-full"
                    >
                        <DonutChart
                            label="Visit cap usage"
                            segments={[
                                {
                                    label: "Used",
                                    value: visitCap.used,
                                    tone: "accent",
                                },
                                {
                                    label: "Remaining",
                                    value: remaining,
                                    tone: "track",
                                },
                            ]}
                        />
                        <hr className="border-border" />
                        <DetailGrid
                            columns={2}
                            className="gap-x-6 gap-y-5"
                            items={[
                                {
                                    label: "Utilization",
                                    value: formatPercent(
                                        visitCap.limit === 0
                                            ? 0
                                            : visitCap.used / visitCap.limit,
                                    ),
                                },
                                {
                                    label: "Billing cycle",
                                    value: `${formatDate(visitCap.cycleStart)} – ${formatDate(visitCap.cycleEnd)}`,
                                },
                                {
                                    label: "Plan tier",
                                    value: `${visitCap.planName} (${formatNumber(visitCap.limit)} Monthly Visits)`,
                                },
                            ]}
                        />
                    </SectionCard>

                    <div className="flex flex-col gap-6">
                        <MetricGroup className="sm:grid-cols-1 lg:grid-cols-1">
                            <MetricCard
                                label="Patients with no visit today"
                                value={overview.patientsWithoutVisitToday}
                                hint="Scheduled today, not yet visited"
                                className="p-6"
                            />
                        </MetricGroup>
                        <SectionCard
                            title="Carers On shift vs Off shift"
                            actions={
                                <Badge tone="neutral" size="md">
                                    {`${formatNumber(totalCarers)} Active Staff`}
                                </Badge>
                            }
                        >
                            <DonutChart
                                label="Carer shift coverage"
                                segments={[
                                    {
                                        label: "On shift",
                                        value: carers.onShift,
                                        valueText: `${formatNumber(carers.onShift)} (${formatPercent(share(carers.onShift), 1)})`,
                                        tone: "accent",
                                    },
                                    {
                                        label: "Off shift",
                                        value: carers.offShift,
                                        valueText: `${formatNumber(carers.offShift)} (${formatPercent(share(carers.offShift), 1)})`,
                                        tone: "track",
                                    },
                                ]}
                            />
                        </SectionCard>
                    </div>
                </div>

                <ActiveVisitsCard activeCount={overview.activeVisits} />
            </div>
        </div>
    );
}
