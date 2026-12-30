"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";

import {
    DataTable,
    Pagination,
    tableFilter,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { BillingRateDialog } from "@/features/billing/components/BillingRateDialog";
import { EffectiveDateFilter } from "@/features/billing/components/EffectiveDateFilter";
import {
    CELL,
    CellText,
    missing,
    RATE_COLUMNS,
} from "@/features/billing/components/rateColumns";
import { BanknoteSolidIcon } from "@/features/billing/icons";
import {
    configureRateStub,
    useRatesStub,
} from "@/features/billing/stubs/billingRates";
import type { PlanRate, RateInput } from "@/features/billing/types";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { useAppSelector } from "@/redux/hook";

const PAGE_SIZE = 10;

/** The Figma card: 20px padding with its border, a 16px label, natural line heights. */
const CARD = {
    className: "p-4.75 shadow-xs",
    labelClassName: "text-base leading-[normal]",
    valueClassName: "leading-[normal] normal-nums",
    hintClassName: "leading-[normal]",
};

const FILTERS = { effective: tableFilter.isoDateRange() };

const COLUMNS: DataTableColumn<PlanRate>[] = [
    {
        id: "plan",
        header: "Plan",
        cell: rate => <CellText>{rate.planName ?? missing}</CellText>,
        rowLink: true,
        className: `${CELL} min-w-40.25`,
    },
    ...RATE_COLUMNS,
];

/**
 * Billing Rate Configuration (spec 0025, Figma nodes 4604:120257 filled and
 * 4604:120357 empty): the figures, each plan's rate, and configuring a plan's
 * first rate. UI only. Reads the URL, so it sits inside Suspense.
 */
export function BillingRatesScreen() {
    const details = useRatesStub(); // STUB: becomes the billing rates and summary queries
    const user = useAppSelector(selectUser);
    const [open, setOpen] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    // A plan whose first rate is still waiting shows that rate.
    const rates = details.flatMap(d => d.current ?? d.scheduled ?? []);
    const unconfigured = details
        .filter(d => !d.current && !d.scheduled)
        .map(d => d.plan);
    const scheduled = details.filter(d => d.scheduled);

    const params = useTableParams({ sortableFields: [], filters: FILTERS });
    const range = params.filters.effective;
    const visible = rates.filter(
        ({ effectiveDate }) =>
            !range ||
            (effectiveDate !== null &&
                effectiveDate >= range.from &&
                effectiveDate <= range.to),
    ); // STUB: the endpoint takes `from` and `to`
    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    const configure = async (planId: string, input: RateInput) => {
        await configureRateStub(planId, input, user?.fullName ?? null); // STUB: becomes the configure rate mutation
        const name = details.find(d => d.plan.id === planId)?.plan.name;
        const later = input.effectiveDate > toIsoDate(new Date());
        notify.success(
            later ? "Billing rate scheduled" : "Billing rate configured",
            later
                ? `The ${name} plan's rate takes effect on ${formatDate(input.effectiveDate)}.`
                : `The ${name} plan's rate is in effect.`,
        );
    };

    const configureButton = (
        <Button
            size="lg"
            className="gap-2 text-base font-semibold"
            onClick={() => setOpen(true)}
        >
            <PlusIcon
                data-icon="inline-start"
                aria-hidden="true"
                className="size-6"
            />
            Configure Billing Rate
        </Button>
    );

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                titleRef={titleRef}
                className="[&>div]:items-center"
                title="Billing Rate Configuration"
                description={
                    <span className="block text-base leading-[normal]">
                        Configure subscription fees and overage charges for each
                        plan, and schedule when rate changes take effect.
                    </span>
                }
                actions={
                    <Can permission="SUBSCRIPTION_BILLING.write">
                        {unconfigured.length > 0 ? (
                            configureButton
                        ) : (
                            <DisabledReason reason="Every plan has a rate. Open a plan to update it.">
                                {configureButton}
                            </DisabledReason>
                        )}
                    </Can>
                }
            />
            <div className="flex flex-col gap-6">
                <MetricGroup className="lg:grid-cols-3">
                    <MetricCard
                        label="Configured plans"
                        value={details.filter(d => d.current).length}
                        hint="Plans with active billing rate"
                        {...CARD}
                    />
                    <MetricCard
                        label="Scheduled changes"
                        value={scheduled.length}
                        hint="Upcoming rate updates"
                        {...CARD}
                    />
                    <MetricCard
                        label="Affected tenants"
                        value={scheduled.reduce(
                            (sum, d) => sum + d.plan.assignedTenants,
                            0,
                        )}
                        hint="Tenants to be notified of rate changes"
                        {...CARD}
                    />
                </MetricGroup>
                {/* 23px and 15px, because the Figma's padding includes the border. */}
                <section
                    aria-label="Plan billing rates"
                    className="border-border bg-card flex flex-col gap-5 rounded-xl border p-5.75 pb-3.75"
                >
                    <EffectiveDateFilter
                        value={range}
                        onChange={effective => params.setFilters({ effective })}
                    />
                    {rates.length === 0 ? (
                        <NoRates onConfigure={() => setOpen(true)} />
                    ) : (
                        <DataTable
                            {...params.tableProps}
                            embedded
                            className="-mx-5.75"
                            label="Plan billing rates"
                            columns={COLUMNS}
                            data={visible.slice(start, start + PAGE_SIZE)}
                            getRowId={rate => rate.id}
                            getRowHref={rate => `/billing/${rate.planId}`}
                            totalPages={totalPages}
                            pageSize={PAGE_SIZE}
                            alwaysShowPagination
                            status="success" // STUB: becomes toTableStatus(query)
                            onRetry={() => {}} // STUB: becomes the query's refetch
                            empty={{
                                icon: BanknoteSolidIcon,
                                title: "No billing records yet",
                            }}
                        />
                    )}
                </section>
            </div>

            <BillingRateDialog
                open={open}
                onOpenChange={setOpen}
                plans={unconfigured}
                onSave={configure}
                returnFocusTo={titleRef}
            />
        </div>
    );
}

/** No rate exists at all: the Figma draws it without the table's borders. */
function NoRates({ onConfigure }: { onConfigure: () => void }) {
    return (
        <div>
            <EmptyState
                size="panel"
                icon={BanknoteSolidIcon}
                title="No billing records yet"
                text="Billing records will appear here once subscription rates have been configured and tenant billing activity begins"
                className="min-h-101 gap-6"
                action={
                    <Can permission="SUBSCRIPTION_BILLING.write">
                        <Button
                            variant="secondary"
                            size="sm"
                            className="gap-2 font-semibold"
                            onClick={onConfigure}
                        >
                            <PlusIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                                className="size-5"
                            />
                            Configure Billing Rate
                        </Button>
                    </Can>
                }
            />
            <Pagination
                page={1}
                totalPages={1}
                onPageChange={() => {}}
                label="Billing rates pages"
                alwaysShow
                className="pt-3"
            />
        </div>
    );
}

/** Holds the page's shape while the URL is read. */
export function BillingRatesFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span role="status" className="sr-only">
                Loading billing rates
            </span>
            <Skeleton className="h-14 w-full max-w-3xl" />
            <div className="flex flex-col gap-6">
                <Skeleton className="h-34 w-full" />
                <Skeleton className="h-119 w-full" />
            </div>
        </div>
    );
}
