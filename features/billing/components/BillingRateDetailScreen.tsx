"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { notFound } from "next/navigation";
import { PencilIcon, XIcon } from "lucide-react";

import {
    DataTable,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { ClashDialog, ConfirmDialog } from "@/components/patterns/dialogs";
import { PageHeader, type BreadcrumbItem } from "@/components/patterns/page";
import { EmptyState, Loaded } from "@/components/patterns/states";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { billingQueries } from "@/features/billing/api/billingQueries";
import { BillingRateDialog } from "@/features/billing/components/BillingRateDialog";
import {
    CELL,
    dateText,
    missing,
    priceText,
    RATE_COLUMNS,
    RateBadge,
} from "@/features/billing/components/rateColumns";
import { StartTodayDialog } from "@/features/billing/components/StartTodayDialog";
import { CashSolidIcon } from "@/features/billing/icons";
import { useRateActions } from "@/features/billing/hooks/useRateActions";
import { newestFirst, planHeading } from "@/features/billing/rates";
import type { PlanRate, RateDetail } from "@/features/billing/types";
import { Can } from "@/features/permissions/components/Can";
import { planTitle } from "@/features/plans/planTitle";
import { MoneyIcon } from "@/features/shell/icons";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Billings", href: "/billing", icon: MoneyIcon },
    { label: "Billing rates", href: "/billing" },
    { label: "Billing rate detail" },
];

const HISTORY_COLUMNS: DataTableColumn<PlanRate>[] = [
    ...RATE_COLUMNS,
    {
        id: "status",
        header: "Status",
        cell: rate => <RateBadge status={rate.status} />,
        className: CELL,
    },
];

/**
 * One plan's billing rate (spec 0025, Figma nodes 4604:120415 with no change
 * waiting and 4604:120549 with one): the current rate, the scheduled change
 * and every version. Reads the URL, so it sits inside Suspense.
 */
export function BillingRateDetailScreen({ planId }: { planId: string }) {
    const query = useQuery(billingQueries.detail(planId));
    const status = query.error?.status;
    // ASSUMED: an id that is not a UUID answers 400, an unknown one 404.
    if (!query.data && (status === 404 || status === 400)) notFound();
    return (
        <Loaded query={query} label="this billing rate">
            {detail => <BillingRateDetail detail={detail} />}
        </Loaded>
    );
}

function BillingRateDetail({ detail }: { detail: RateDetail }) {
    const { plan, current, scheduled, history } = detail;
    const heading = planHeading(plan.name);
    const actions = useRateActions();
    // Each keeps the rate it opened with, so a refresh behind it cannot change
    // what the admin is editing or was asked about.
    const [update, setUpdate] = React.useState<{
        open: boolean;
        from: PlanRate | null;
    }>({ open: false, from: null });
    const [cancel, setCancel] = React.useState<{
        open: boolean;
        rate: PlanRate | null;
        keepsRate: boolean;
    }>({ open: false, rate: null, keepsRate: false });
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const status = current?.status ?? scheduled?.status;

    return (
        <div className="flex flex-col gap-8">
            {/* This Figma frame draws a 28px bold title, 7px above its text. */}
            <PageHeader
                titleRef={titleRef}
                className="[&_h1]:text-[1.75rem] [&_h1]:leading-[normal] [&_h1]:font-bold [&>div]:items-center [&>div>div:first-child]:gap-1.75 [&>div>div:first-child>div]:gap-2.5"
                breadcrumb={BREADCRUMB}
                title={`${heading} — Billing Rate`}
                titleAddon={
                    <>
                        {status && <RateBadge status={status} />}
                        {plan.status === "ARCHIVED" && (
                            <Badge tone="neutral">Archived</Badge>
                        )}
                    </>
                }
                description={
                    <span className="block text-base leading-[normal]">
                        {`Manage active billing rates, scheduled changes, and full version history for the ${planTitle(plan.name)}.`}
                    </span>
                }
                actions={
                    <Can permission="SUBSCRIPTION_BILLING.write">
                        {scheduled ? (
                            <Button
                                key="cancel"
                                size="lg"
                                className="gap-2 text-base font-semibold"
                                onClick={() =>
                                    setCancel({
                                        open: true,
                                        rate: scheduled,
                                        keepsRate: current !== null,
                                    })
                                }
                            >
                                <XIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                    className="size-6"
                                />
                                Cancel Scheduled Rate
                            </Button>
                        ) : (
                            <Button
                                key="update"
                                size="lg"
                                className="gap-2 text-base font-semibold"
                                onClick={() =>
                                    setUpdate({ open: true, from: current })
                                }
                            >
                                <PencilIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                    className="size-6"
                                />
                                {current ? "Update Rate" : "Configure Rate"}
                            </Button>
                        )}
                    </Can>
                }
            />

            <div className="flex flex-col gap-6">
                <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_460px]">
                    <RateCard title="Current billing rates">
                        {current ? (
                            <RateFields
                                items={[
                                    ["Plan", heading],
                                    [
                                        "Assigned tenants",
                                        formatNumber(plan.assignedTenants),
                                    ],
                                    [
                                        "Monthly fee",
                                        priceText(current.monthlyFee),
                                    ],
                                    [
                                        "Annual fee",
                                        priceText(current.annualFee),
                                    ],
                                    [
                                        "Overage per patient",
                                        priceText(current.overagePerPatient),
                                    ],
                                    [
                                        "Overage per carer",
                                        priceText(current.overagePerCarer),
                                    ],
                                    [
                                        "Effective date",
                                        dateText(current.effectiveDate),
                                    ],
                                    [
                                        "Updated by",
                                        <UpdatedBy
                                            key="by"
                                            name={current.updatedByName}
                                        />,
                                    ],
                                ]}
                            />
                        ) : (
                            <NoRate
                                title="No active billing rate"
                                text={
                                    scheduled
                                        ? "This plan's first rate has not taken effect yet."
                                        : "Configure a rate to set this plan's price."
                                }
                            />
                        )}
                    </RateCard>
                    <RateCard
                        title="Scheduled rate changes"
                        badge={scheduled && <RateBadge status="SCHEDULED" />}
                    >
                        {scheduled ? (
                            <RateFields
                                items={[
                                    [
                                        "New monthly fee",
                                        priceText(scheduled.monthlyFee),
                                    ],
                                    [
                                        "New annual fee",
                                        priceText(scheduled.annualFee),
                                    ],
                                    [
                                        "New overage per patient",
                                        priceText(scheduled.overagePerPatient),
                                    ],
                                    [
                                        "New overage per carer",
                                        priceText(scheduled.overagePerCarer),
                                    ],
                                    [
                                        "Effective date",
                                        dateText(scheduled.effectiveDate),
                                    ],
                                    [
                                        "Updated by",
                                        <UpdatedBy
                                            key="by"
                                            name={scheduled.updatedByName}
                                        />,
                                    ],
                                ]}
                            />
                        ) : (
                            <NoRate
                                title="No scheduled rate changes"
                                text="There are no upcoming billing rate changes scheduled for this plan."
                            />
                        )}
                    </RateCard>
                </div>
                <RateHistory rates={newestFirst(history)} />
            </div>

            <BillingRateDialog
                open={update.open}
                onOpenChange={open => setUpdate(u => ({ ...u, open }))}
                plans={plan}
                current={update.from}
                onSave={(_planId, input, onRead) =>
                    actions.configure(plan, update.from, input, onRead)
                }
                returnFocusTo={titleRef}
            >
                <ClashDialog {...actions.clashDialog} />
                <StartTodayDialog {...actions.startDialog} />
            </BillingRateDialog>
            <ConfirmDialog
                open={cancel.open}
                onOpenChange={open => setCancel(c => ({ ...c, open }))}
                tone="danger"
                title="Cancel Scheduled Rate Change?"
                description={
                    cancel.keepsRate
                        ? "Are you sure you want to cancel this scheduled billing rate change? The current active rates will remain unchanged."
                        : "Are you sure you want to cancel this scheduled billing rate? The plan will have no billing rate."
                }
                confirmLabel="Cancel Rate Change"
                returnFocusTo={titleRef}
                onConfirm={async () => {
                    if (cancel.rate)
                        await actions.cancelScheduled(plan, cancel.rate);
                }}
            />
        </div>
    );
}

/** A Figma detail card: 8px corners, no shadow, 24px padding with its border. */
function RateCard({
    title,
    badge,
    className,
    children,
}: {
    title: string;
    badge?: React.ReactNode;
    className?: string;
    children: React.ReactNode;
}) {
    const titleId = React.useId();
    return (
        <section
            aria-labelledby={titleId}
            className={cn(
                "border-border bg-card flex min-w-0 flex-col gap-5 rounded-md border p-5.75",
                className,
            )}
        >
            <div className="flex flex-col gap-3">
                <h2
                    id={titleId}
                    className="text-foreground text-lg leading-[normal] font-bold"
                >
                    {title}
                </h2>
                {badge}
            </div>
            {children}
        </section>
    );
}

/** Label and value pairs, two across, at this Figma's 14px and 16px. */
function RateFields({
    items,
}: {
    items: readonly (readonly [label: string, value: React.ReactNode])[];
}) {
    return (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
            {items.map(([label, value]) => (
                <div key={label} className="flex min-w-0 flex-col gap-1.5">
                    <dt className="text-muted-foreground text-sm leading-4.5">
                        {label}
                    </dt>
                    <dd className="text-foreground text-base leading-5.25 font-medium break-words">
                        {value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

function UpdatedBy({ name }: { name: string | null }) {
    if (!name) return missing;
    return (
        <span className="flex items-center gap-2">
            <Avatar
                name={name}
                size="xs"
                decorative
                className="text-[0.625rem]"
            />
            <span className="min-w-0">{name}</span>
        </span>
    );
}

function NoRate({ title, text }: { title: string; text: string }) {
    return (
        <EmptyState
            size="panel"
            icon={CashSolidIcon}
            title={title}
            text={text}
            className="min-h-0 flex-1 [&_p:last-child]:max-w-69.5"
        />
    );
}

/** Every version of the rate, newest first. */
function RateHistory({ rates }: { rates: readonly PlanRate[] }) {
    const params = useTableParams({ sortableFields: [] });
    const totalPages = Math.ceil(rates.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    return (
        <RateCard title="Rate configuration history" className="pb-9.75">
            <DataTable
                {...params.tableProps}
                embedded
                className="-mx-5.75 gap-2.5"
                label="Rate versions"
                columns={HISTORY_COLUMNS}
                data={rates.slice(start, start + PAGE_SIZE)}
                getRowId={rate => rate.id}
                totalPages={totalPages}
                pageSize={PAGE_SIZE}
                alwaysShowPagination
                status="success" // The page loads before this shows.
                onRetry={() => {}}
                empty={{
                    icon: CashSolidIcon,
                    title: "No rate versions yet",
                    text: "Each rate you configure for this plan will appear here.",
                }}
            />
        </RateCard>
    );
}

/** Holds the page's shape while the URL is read. */
export function BillingRateDetailFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span role="status" className="sr-only">
                Loading billing rate
            </span>
            <Skeleton className="h-27 w-full max-w-3xl" />
            <div className="flex flex-col gap-6">
                <Skeleton className="h-84 w-full" />
                <Skeleton className="h-125 w-full" />
            </div>
        </div>
    );
}
