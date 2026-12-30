"use client";

import { Switch } from "@/components/ui/switch";
import {
    dateText,
    dateTimeText,
    DETAIL_GRID,
    DetailCard,
    Field,
    PersonName,
} from "@/features/tenants/components/TenantBits";
import { featureLabel, hoursText } from "@/features/tenants/tenantLabels";
import type { TenantFeature, TenantRecord } from "@/features/tenants/types";
import { formatDateTime, formatNumber } from "@/lib/format";

/** Subscription (Figma node 4604:118207). */
export function SubscriptionTab({ record }: { record: TenantRecord }) {
    const { tenant, subscription } = record;
    const log = subscription.events.filter(e => e.kind === "CONFIGURATION");

    return (
        <div className={`${DETAIL_GRID} items-start`}>
            <div className="flex min-w-0 flex-col gap-6">
                <DetailCard title="Subscription details">
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
                        <Field label="Start date">
                            {dateText(tenant.startDate)}
                        </Field>
                        <Field label="Renewal date">
                            {dateText(tenant.renewalDate)}
                        </Field>
                        <Field label="Visit duration cap">
                            {subscription.visitHoursCap === null
                                ? "No limit"
                                : hoursText(subscription.visitHoursCap)}
                        </Field>
                        <Field label="Maximum active patient count">
                            {subscription.maxPatients === null
                                ? "No limit"
                                : formatNumber(subscription.maxPatients)}
                        </Field>
                    </dl>
                </DetailCard>
                <DetailCard title="Feature access">
                    <FeatureTable features={subscription.features} />
                </DetailCard>
            </div>
            <div className="flex min-w-0 flex-col gap-6">
                <DetailCard title="Subscription configuration details">
                    <dl className="flex flex-col gap-5">
                        <Field label="Last updated by">
                            <PersonName name={subscription.updatedBy} />
                        </Field>
                        <Field label="Last updated at">
                            {dateTimeText(subscription.updatedAt)}
                        </Field>
                    </dl>
                </DetailCard>
                <DetailCard title="Subscription configuration log">
                    {log.length === 0 ? (
                        <p className="text-muted-foreground text-sm">
                            No configuration changes yet.
                        </p>
                    ) : (
                        <ol className="flex flex-col gap-5">
                            {log.map(entry => (
                                <li
                                    key={entry.id}
                                    className="flex flex-col gap-1.5"
                                >
                                    <span className="text-foreground text-base leading-5.25 font-medium break-words">
                                        {entry.event}
                                    </span>
                                    <span className="text-muted-foreground text-sm leading-4.5">
                                        {[
                                            entry.initiatedBy,
                                            formatDateTime(entry.at),
                                        ]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    )}
                </DetailCard>
            </div>
        </div>
    );
}

/** To read only: Subscription configuration is where the switches change. */
function FeatureTable({ features }: { features: readonly TenantFeature[] }) {
    return (
        <table
            aria-label="Feature access"
            className="w-full table-fixed border-separate border-spacing-0"
        >
            <thead>
                <tr className="text-muted-foreground [&>th]:border-border h-11 text-left text-sm [&>th]:border-b [&>th]:font-medium">
                    <th scope="col">Feature</th>
                    <th scope="col" className="px-3 sm:px-6">
                        Plan Access
                    </th>
                    <th scope="col" className="text-center">
                        Tenant Access
                    </th>
                </tr>
            </thead>
            <tbody className="text-foreground text-base">
                {features.map(
                    ({ key, planIncludes, tenantEnabled }) =>
                        key && (
                            <tr key={key} className="h-15">
                                <th
                                    scope="row"
                                    className="py-2 text-left font-normal"
                                >
                                    {featureLabel(key)}
                                </th>
                                <td className="px-3 sm:px-6">
                                    {planIncludes ? "Included" : "Not included"}
                                </td>
                                <td className="text-center">
                                    <Switch
                                        size="sm"
                                        className="pointer-events-none align-middle"
                                        // Shows a state, so it is no tab stop.
                                        inert
                                        aria-hidden="true"
                                        tabIndex={-1}
                                        readOnly
                                        checked={tenantEnabled}
                                    />
                                    <span className="sr-only">
                                        {tenantEnabled ? "On" : "Off"}
                                    </span>
                                </td>
                            </tr>
                        ),
                )}
            </tbody>
        </table>
    );
}
