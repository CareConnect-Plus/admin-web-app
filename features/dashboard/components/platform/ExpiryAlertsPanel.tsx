"use client";

import { EmptyState } from "@/components/patterns/states";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
    DashboardPanel,
    ViewAllLink,
} from "@/features/dashboard/components/platform/DashboardPanel";
import { CalendarTickSolidIcon } from "@/features/dashboard/icons";
import type { PlatformTenant } from "@/features/dashboard/types";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatMoney } from "@/lib/format";

/** Three fit beside the right column, as in the Figma. */
const MAX_ALERTS = 3;

/** A renewal this close turns red. The Figma shows 4 days red and 10 amber. */
const URGENT_DAYS = 7;

function daysLeftText(days: number) {
    if (days < 0) return "Expired";
    if (days === 0) return "Expires today";
    return `${days} ${days === 1 ? "day" : "days"} left`;
}

/** The tenants whose subscription renews soon. Undefined `tenants` are still loading. */
export function ExpiryAlertsPanel({
    tenants,
}: {
    tenants: readonly PlatformTenant[] | undefined;
}) {
    return (
        <DashboardPanel
            title="Subscription Expiry Alerts"
            description="Tenants approaching renewal"
            action={
                <Can permission="SUBSCRIPTION_BILLING.read">
                    <ViewAllLink href="/renewals" of="subscription renewals" />
                </Can>
            }
        >
            {tenants === undefined ? (
                <AlertsFallback />
            ) : tenants.length === 0 ? (
                <EmptyState
                    size="panel"
                    icon={CalendarTickSolidIcon}
                    title="No subscription expiry alerts"
                    text="There are currently no subscriptions approaching their expiry dates. Alerts will appear here when a tenant’s renewal date is approaching."
                />
            ) : (
                <ul className="flex flex-col gap-5">
                    {nearestFirst(tenants)
                        .slice(0, MAX_ALERTS)
                        .map(tenant => (
                            <ExpiryAlert key={tenant.id} tenant={tenant} />
                        ))}
                </ul>
            )}
        </DashboardPanel>
    );
}

/** The contract promises no order, and only the first few show. */
function nearestFirst(tenants: readonly PlatformTenant[]) {
    return [...tenants].sort(
        (a, b) =>
            (a.daysLeft ?? Number.MAX_SAFE_INTEGER) -
            (b.daysLeft ?? Number.MAX_SAFE_INTEGER),
    );
}

function AlertsFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-5">
            <span role="status" className="sr-only">
                Loading subscription expiry alerts
            </span>
            {Array.from({ length: MAX_ALERTS }, (_, index) => (
                <Skeleton key={index} className="h-22 w-full rounded-xl" />
            ))}
        </div>
    );
}

function ExpiryAlert({ tenant }: { tenant: PlatformTenant }) {
    const { reference, name, planName, monthlyFee, renewalDate, daysLeft } =
        tenant;

    return (
        <li className="border-border bg-muted flex flex-col gap-2 rounded-xl border p-4.75">
            <div className="flex items-center justify-between gap-4">
                <p className="text-foreground min-w-0 text-lg leading-5.75 font-bold break-words">
                    {name}
                </p>
                {typeof daysLeft === "number" && (
                    <Badge
                        tone={daysLeft <= URGENT_DAYS ? "danger" : "warning"}
                        className="font-semibold"
                    >
                        {daysLeftText(daysLeft)}
                    </Badge>
                )}
            </div>
            <p className="text-muted-foreground text-sm leading-[normal]">
                {reference}
                {planName && (
                    <>
                        {" • "}
                        <strong className="font-bold">{planName}</strong>
                    </>
                )}
                {typeof monthlyFee === "number" &&
                    ` (${formatMoney(monthlyFee)}/mo)`}
                {renewalDate && ` • Renews ${formatDate(renewalDate)}`}
            </p>
        </li>
    );
}
