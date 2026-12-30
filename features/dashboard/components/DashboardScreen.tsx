"use client";

import { useQuery } from "@tanstack/react-query";

import {
    DetailGrid,
    MetricCard,
    MetricGroup,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import {
    AccessDeniedState,
    QueryErrorState,
} from "@/components/patterns/states";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { dashboardQueries } from "@/features/dashboard/api/dashboardQueries";
import { ActiveVisitsCard } from "@/features/dashboard/components/ActiveVisitsCard";
import { DonutChart } from "@/features/dashboard/components/DonutChart";
import type {
    CarersOnShift,
    DashboardOverview,
    VisitCapUsage,
} from "@/features/dashboard/types";
import { useCan } from "@/features/permissions/hooks/useCan";
import { isAccessDenied } from "@/lib/api/errors";
import { formatDate, formatNumber, formatPercent } from "@/lib/format";
import { useAppSelector } from "@/redux/hook";

const PANEL = "border-border bg-card rounded-xl border shadow-sm";

/**
 * The tenant's Operational Dashboard: headline figures, visit cap usage, carer
 * shift coverage and the live visit table, refreshing every 30 seconds. Home
 * opens for every signed in admin, but the endpoints need Read on Dashboard,
 * so without it the page says so and calls nothing.
 */
export function DashboardScreen() {
    const canRead = useCan("DASHBOARD.read");

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Operational Dashboard"
                description="Real time care delivery oversight across active visits, shift coverage, incidents, and subscription visit capacity."
            />
            {canRead ? <DashboardBody /> : <NoAccess />}
        </div>
    );
}

function NoAccess() {
    return (
        <div className={PANEL}>
            <AccessDeniedState />
        </div>
    );
}

function DashboardBody() {
    const query = useQuery(dashboardQueries.overview());

    // Access can be taken away while the page is open. Both endpoints need the
    // same permission, so one refusal removes the figures and the visits.
    if (query.isError && isAccessDenied(query.error)) return <NoAccess />;

    return (
        <>
            {query.isError && !query.data ? (
                <section aria-label="Dashboard figures" className={PANEL}>
                    <QueryErrorState
                        error={query.error}
                        onRetry={() => void query.refetch()}
                        title="Could not load the dashboard figures"
                        className="py-8"
                    />
                </section>
            ) : (
                <OverviewFigures overview={query.data} />
            )}
            <ActiveVisitsCard activeCount={query.data?.activeVisits} />
        </>
    );
}

/** The cards and charts. `overview` is undefined while the first load runs. */
function OverviewFigures({
    overview,
}: {
    overview: DashboardOverview | undefined;
}) {
    const user = useAppSelector(selectUser);
    const loading = overview === undefined;

    return (
        <>
            <MetricGroup className="lg:grid-cols-4">
                <MetricCard
                    label="Active visits"
                    loading={loading}
                    value={overview?.activeVisits ?? null}
                />
                <MetricCard
                    label="Visits completed"
                    loading={loading}
                    value={overview?.visitsCompletedToday ?? null}
                />
                <MetricCard
                    label="Scheduled vs Actual"
                    loading={loading}
                    value={overview?.actualVisitsToday ?? null}
                    total={overview?.scheduledVisitsToday}
                />
                <MetricCard
                    label="Incidents raised"
                    loading={loading}
                    value={overview?.incidentsRaisedToday ?? null}
                />
            </MetricGroup>

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
                <SectionCard
                    title="Subscription Visit Cap Utilization"
                    description={`Current monthly billing cycle visit quota consumption${user ? ` for ${user.organisationName}` : ""}.`}
                    className="h-full"
                >
                    {loading ? (
                        <ChartFallback label="Loading visit cap usage" />
                    ) : overview.visitCap ? (
                        <VisitCap visitCap={overview.visitCap} />
                    ) : (
                        <NoFigures />
                    )}
                </SectionCard>

                <div className="flex flex-col gap-6">
                    <MetricGroup className="sm:grid-cols-1 lg:grid-cols-1">
                        <MetricCard
                            label="Patients with no visit today"
                            loading={loading}
                            value={overview?.patientsNotVisitedToday ?? null}
                            hint="Scheduled today, not yet visited"
                            className="p-6"
                        />
                    </MetricGroup>
                    <SectionCard
                        title="Carers On shift vs Off shift"
                        actions={
                            overview?.carers && (
                                <Badge tone="neutral" size="md">
                                    {`${formatNumber(overview.carers.activeStaff)} Active Staff`}
                                </Badge>
                            )
                        }
                    >
                        {loading ? (
                            <ChartFallback label="Loading carer shift coverage" />
                        ) : overview.carers ? (
                            <CarerShifts carers={overview.carers} />
                        ) : (
                            <NoFigures />
                        )}
                    </SectionCard>
                </div>
            </div>
        </>
    );
}

/** With no monthly cap there is no share to draw, so only the ring is left out. */
function VisitCap({ visitCap }: { visitCap: VisitCapUsage }) {
    const { used, planTier, cycleStart, cycleEnd } = visitCap;
    const cap = visitCap.cap ?? null;
    const percent = visitCap.utilisationPercent ?? null;

    return (
        <>
            {cap !== null && (
                <>
                    <DonutChart
                        label="Visit cap usage"
                        segments={[
                            { label: "Used", value: used, tone: "accent" },
                            {
                                label: "Remaining",
                                value: Math.max(
                                    visitCap.remaining ?? cap - used,
                                    0,
                                ),
                                tone: "track",
                            },
                        ]}
                    />
                    <hr className="border-border" />
                </>
            )}
            <DetailGrid
                columns={2}
                className="gap-x-6 gap-y-5"
                items={[
                    cap === null
                        ? { label: "Visits used", value: formatNumber(used) }
                        : {
                              label: "Utilization",
                              value:
                                  percent === null
                                      ? null
                                      : formatPercent(percent / 100),
                          },
                    {
                        label: "Billing cycle",
                        value:
                            cycleStart && cycleEnd
                                ? `${formatDate(cycleStart)} – ${formatDate(cycleEnd)}`
                                : null,
                    },
                    {
                        label: "Plan tier",
                        value:
                            planTier && cap !== null
                                ? `${planTier} (${formatNumber(cap)} Monthly Visits)`
                                : planTier,
                    },
                    ...(cap === null
                        ? [{ label: "Monthly cap", value: "No cap set" }]
                        : []),
                ]}
            />
        </>
    );
}

function CarerShifts({ carers }: { carers: CarersOnShift }) {
    const { onShift, offShift } = carers;
    const total = onShift + offShift;
    const withShare = (part: number) =>
        `${formatNumber(part)} (${formatPercent(total === 0 ? 0 : part / total, 1)})`;

    return (
        <DonutChart
            label="Carer shift coverage"
            segments={[
                {
                    label: "On shift",
                    value: onShift,
                    valueText: withShare(onShift),
                    tone: "accent",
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

function NoFigures() {
    return <p className="text-muted-foreground text-sm">Not available</p>;
}

function ChartFallback({ label }: { label: string }) {
    return (
        <div aria-busy="true" className="flex items-center gap-6">
            <span role="status" className="sr-only">
                {label}
            </span>
            <Skeleton className="size-40 shrink-0 rounded-full" />
            <Skeleton className="h-16 w-full" />
        </div>
    );
}
