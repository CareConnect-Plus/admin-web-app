"use client";

import * as React from "react";

import {
    DataTable,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { Badge } from "@/components/ui/badge";
import { CellText, missing } from "@/features/billing/components/rateColumns";
import { planTitle } from "@/features/plans/components/PlanCard";
import {
    PAYMENT_STATUS,
    RENEWAL_METHOD_LABEL,
    SUBSCRIPTION_STATUS,
} from "@/features/renewals/status";
import { CalendarTickIcon } from "@/features/shell/icons";
import {
    dateText,
    DETAIL_GRID,
    DetailCard,
    Field,
} from "@/features/tenants/components/TenantBits";
import {
    daysText,
    EVENT_STATUS,
    EXPIRY_NOTICE_DAYS,
} from "@/features/tenants/tenantLabels";
import type { SubscriptionEvent, TenantRecord } from "@/features/tenants/types";
import { formatDateTime } from "@/lib/format";

const PAGE_SIZE = 5;

/** 44px headers and 72px rows, as in the Figma. */
const CELL = "h-10.5 text-sm whitespace-nowrap [td&]:h-18 [td&]:py-3.5";

const COLUMNS: DataTableColumn<SubscriptionEvent>[] = [
    {
        id: "date",
        header: "Date",
        cell: event => <CellText>{formatDateTime(event.at)}</CellText>,
        className: CELL,
    },
    {
        id: "event",
        header: "Event",
        cell: event => <CellText>{event.event}</CellText>,
        className: CELL,
    },
    {
        id: "description",
        header: "Description",
        cell: event => <CellText>{event.description ?? missing}</CellText>,
        className: `${CELL} w-87 min-w-72 [td&]:whitespace-normal`,
    },
    {
        id: "initiatedBy",
        header: "Initiated By",
        cell: event => <CellText>{event.initiatedBy ?? missing}</CellText>,
        className: CELL,
    },
    {
        id: "status",
        header: "Status",
        cell: event =>
            event.status ? (
                <Badge tone="success" dot className="font-semibold">
                    {EVENT_STATUS[event.status]}
                </Badge>
            ) : (
                missing
            ),
        className: CELL,
    },
];

/** Renewal Details (Figma node 4604:118320). */
export function RenewalTab({ record }: { record: TenantRecord }) {
    const { tenant, subscription } = record;
    const payment =
        tenant.paymentStatus && PAYMENT_STATUS[tenant.paymentStatus];
    const status =
        tenant.subscriptionStatus &&
        SUBSCRIPTION_STATUS[tenant.subscriptionStatus];

    return (
        <div className="flex flex-col gap-6">
            <div className={DETAIL_GRID}>
                <DetailCard title="Renewal & payment">
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
                        <Field label="Subscription plan">
                            {tenant.planName && planTitle(tenant.planName)}
                        </Field>
                        <Field label="Payment status">
                            {payment && (
                                <Badge
                                    tone={payment.tone}
                                    className="font-semibold"
                                >
                                    {payment.label}
                                </Badge>
                            )}
                        </Field>
                        <Field label="Last payment date">
                            {dateText(tenant.lastPaymentOn)}
                        </Field>
                        <Field label="Next payment date">
                            {dateText(tenant.renewalDate)}
                        </Field>
                        <Field label="Renewal method">
                            {tenant.renewalMethod &&
                                RENEWAL_METHOD_LABEL[tenant.renewalMethod]}
                        </Field>
                        <Field label="Subscription status">
                            {status && (
                                <Badge
                                    tone={status.tone}
                                    className="font-semibold"
                                >
                                    {status.label}
                                </Badge>
                            )}
                        </Field>
                    </dl>
                </DetailCard>
                <DetailCard title="Expiry details">
                    <dl className="flex flex-col gap-5">
                        <Field label="Grace period">
                            {daysText(subscription.gracePeriodDays)}
                        </Field>
                        <Field label="Primary contact’s email address">
                            {tenant.contactEmail}
                        </Field>
                        <Field label="Expiry notifications">
                            <span className="flex flex-wrap gap-3">
                                {EXPIRY_NOTICE_DAYS.map(days => (
                                    <Badge
                                        key={days}
                                        tone="neutral"
                                        className="font-semibold"
                                    >
                                        {daysText(days)}
                                    </Badge>
                                ))}
                            </span>
                        </Field>
                    </dl>
                </DetailCard>
            </div>
            <RenewalEvents
                events={subscription.events.filter(e => e.kind === "RENEWAL")}
            />
        </div>
    );
}

function RenewalEvents({ events }: { events: readonly SubscriptionEvent[] }) {
    const titleId = React.useId();
    const [page, setPage] = React.useState(1);
    const totalPages = Math.max(1, Math.ceil(events.length / PAGE_SIZE));
    const current = Math.min(page, totalPages);
    const start = (current - 1) * PAGE_SIZE;

    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex min-w-0 flex-col gap-5 rounded-md border pt-6 pb-10"
        >
            <h2
                id={titleId}
                className="text-foreground px-6 text-lg leading-[normal] font-bold"
            >
                Renewal &amp; Expiry Events
            </h2>
            <DataTable
                embedded
                className="[&>nav]:pt-5.5"
                label="Renewal and expiry events"
                columns={COLUMNS}
                data={events.slice(start, start + PAGE_SIZE)}
                getRowId={event => event.id}
                page={current}
                totalPages={totalPages}
                onPageChange={setPage}
                pageSize={PAGE_SIZE}
                alwaysShowPagination
                sort={null}
                onSortChange={() => {}}
                status="success" // STUB: becomes toTableStatus(query)
                onRetry={() => {}} // STUB: becomes the query's refetch
                hasActiveFilters={false}
                onClearFilters={() => {}}
                empty={{
                    icon: CalendarTickIcon,
                    title: "No renewal events yet",
                    text: "Renewals, reminders and extensions will appear here.",
                }}
            />
        </section>
    );
}
