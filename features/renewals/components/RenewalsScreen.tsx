"use client";

import { useQuery } from "@tanstack/react-query";

import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { QueryErrorState } from "@/components/patterns/states";
import { renewalsQueries } from "@/features/renewals/api/renewalsQueries";
import { RenewalsPanel } from "@/features/renewals/components/RenewalsPanel";
import { isAccessDenied } from "@/lib/api/errors";

/** The Figma card: 20px padding with its border, a 16px label, natural line heights. */
const CARD = {
    className: "p-4.75 shadow-xs",
    labelClassName: "text-base leading-[normal]",
    valueClassName: "leading-[normal] normal-nums",
    hintClassName: "leading-[normal]",
};

const FIGURES = [
    {
        key: "active",
        label: "Active subscriptions",
        hint: "Currently active",
    },
    { key: "expiringSoon", label: "Expiring soon", hint: "Within 30 days" },
    { key: "gracePeriod", label: "In grace period", hint: "Awaiting renewal" },
    {
        key: "expiredOrSuspended",
        label: "Expired / Suspended",
        hint: "Requires attention",
    },
] as const;

/** A failed refresh keeps the figures already shown, unless access was taken away. */
function RenewalFigures() {
    const query = useQuery(renewalsQueries.summary());
    if (query.isError && (!query.data || isAccessDenied(query.error)))
        return (
            <section
                aria-label="Renewal figures"
                className="border-border bg-card rounded-xl border"
            >
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title="Could not load the renewal figures"
                    className="py-8"
                />
            </section>
        );
    return (
        <MetricGroup className="lg:grid-cols-4">
            {FIGURES.map(({ key, label, hint }) => (
                <MetricCard
                    key={key}
                    label={label}
                    hint={hint}
                    loading={query.isPending}
                    value={query.data?.[key] ?? null}
                    {...CARD}
                />
            ))}
        </MetricGroup>
    );
}

/**
 * Every tenant's subscription: how many are active, expiring, in grace or
 * expired, and the renewals table (spec 0021, Figma nodes 4604:117408 filled
 * and 4604:117341 empty).
 */
export function RenewalsScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Subscription Renewal & Expiry Management"
                description={
                    <span className="block text-base leading-[normal]">
                        Monitor tenant subscription renewals, track upcoming
                        expiries, and manage renewal reminders, grace periods
                        and subscription extensions.
                    </span>
                }
            />
            <div className="flex flex-col gap-6">
                <RenewalFigures />
                <RenewalsPanel />
            </div>
        </div>
    );
}
