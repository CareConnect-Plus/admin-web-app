"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";

import {
    DataTable,
    Pagination,
    tableFilter,
    toTableStatus,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { ClashDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import {
    AccessDeniedState,
    EmptyState,
    QueryErrorState,
} from "@/components/patterns/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { billingQueries } from "@/features/billing/api/billingQueries";
import { BillingRateDialog } from "@/features/billing/components/BillingRateDialog";
import { StartTodayDialog } from "@/features/billing/components/StartTodayDialog";
import { EffectiveDateFilter } from "@/features/billing/components/EffectiveDateFilter";
import {
    CELL,
    CellText,
    missing,
    RATE_COLUMNS,
} from "@/features/billing/components/rateColumns";
import { BanknoteSolidIcon } from "@/features/billing/icons";
import { useRateActions } from "@/features/billing/hooks/useRateActions";
import { onePerPlan } from "@/features/billing/rates";
import type { PlanRate, RateInput } from "@/features/billing/types";
import { Can } from "@/features/permissions/components/Can";
import { plansQueries } from "@/features/plans/api/plansQueries";
import type { Plan } from "@/features/plans/types";
import { isAccessDenied } from "@/lib/api/errors";

const PAGE_SIZE = 10;

/** The Figma card: 20px padding with its border, a 16px label, natural line heights. */
const CARD = {
    className: "p-4.75 shadow-xs",
    labelClassName: "text-base leading-[normal]",
    valueClassName: "leading-[normal] normal-nums",
    hintClassName: "leading-[normal]",
};

const FILTERS = { effective: tableFilter.isoDateRange() };

/** `archived` holds the ids of the archived plans. */
const columnsWith = (
    archived: ReadonlySet<string | null>,
): DataTableColumn<PlanRate>[] => [
    {
        id: "plan",
        header: "Plan",
        cell: rate => (
            <CellText>
                <span className="flex items-center gap-2.5">
                    {rate.planName ?? missing}
                    {archived.has(rate.planId) && (
                        <>
                            {/* Keeps the words apart in the link's name. */}{" "}
                            <Badge tone="neutral">Archived</Badge>
                        </>
                    )}
                </span>
            </CellText>
        ),
        rowLink: true,
        className: `${CELL} min-w-40.25`,
    },
    ...RATE_COLUMNS,
];

/** A failed refresh keeps the figures already shown, unless access was taken away. */
function RateFigures() {
    const query = useQuery(billingQueries.summary());
    if (query.isError && (!query.data || isAccessDenied(query.error)))
        return (
            <section
                aria-label="Billing rate figures"
                className="border-border bg-card rounded-xl border"
            >
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title="Could not load the billing rate figures"
                    className="py-8"
                />
            </section>
        );
    return (
        <MetricGroup className="lg:grid-cols-3">
            <MetricCard
                label="Configured plans"
                value={query.data?.configuredPlans ?? null}
                loading={query.isPending}
                hint="Plans with active billing rate"
                {...CARD}
            />
            <MetricCard
                label="Scheduled changes"
                value={query.data?.scheduledChanges ?? null}
                loading={query.isPending}
                hint="Upcoming rate updates"
                {...CARD}
            />
            <MetricCard
                label="Affected tenants"
                value={query.data?.affectedTenants ?? null}
                loading={query.isPending}
                hint="On plans with a scheduled change"
                {...CARD}
            />
        </MetricGroup>
    );
}

/**
 * Billing Rate Configuration (spec 0025, Figma nodes 4604:120257 filled and
 * 4604:120357 empty): the figures, each plan's rate, and configuring a plan's
 * first rate. A plan has one row, so the dates and pages are worked out here
 * from every rate. Reads the URL, so it sits inside Suspense.
 */
export function BillingRatesScreen() {
    const query = useQuery(billingQueries.rates());
    // Plans change elsewhere, so each visit reads them again.
    const plansQuery = useQuery({
        ...plansQueries.list(),
        refetchOnMount: "always",
    });
    const actions = useRateActions();
    // The plans offered stay as they were when the dialog opened, so a save
    // with a lost answer cannot take the chosen plan out of the list.
    const [dialog, setDialog] = React.useState<{
        open: boolean;
        plans: readonly Plan[];
    }>({ open: false, plans: [] });
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const denied = query.isError && isAccessDenied(query.error);
    const rates = query.data && onePerPlan(query.data);
    const plans = plansQuery.data;
    const unconfigured =
        rates &&
        plans?.filter(({ id }) => !rates.some(rate => rate.planId === id));

    const openConfigure = () =>
        setDialog({ open: true, plans: unconfigured ?? [] });
    const columns = columnsWith(
        new Set(
            plans?.filter(p => p.status === "ARCHIVED").map(({ id }) => id),
        ),
    );

    /** Why no first rate can be configured now, or null. */
    const blocked = unconfigured
        ? unconfigured.length > 0
            ? null
            : plans?.length
              ? "Every plan has a rate. Open a plan to update it."
              : "Create a subscription plan first."
        : query.isError || plansQuery.isError
          ? "The plans could not be loaded. Reload the page to try again."
          : "Loading the plans";

    const params = useTableParams({ sortableFields: [], filters: FILTERS });
    const range = params.filters.effective;
    const visible = rates?.filter(
        ({ effectiveDate }) =>
            !range ||
            (effectiveDate !== null &&
                effectiveDate >= range.from &&
                effectiveDate <= range.to),
    );
    const totalPages = visible && Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    const configure = async (
        planId: string,
        input: RateInput,
        onRead: (current: PlanRate | null) => void,
    ) => {
        const plan = dialog.plans.find(({ id }) => id === planId);
        return plan ? actions.configure(plan, null, input, onRead) : "kept";
    };

    const configureButton = (
        <Button
            size="lg"
            className="gap-2 text-base font-semibold"
            onClick={openConfigure}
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
                        {blocked ? (
                            <DisabledReason reason={blocked}>
                                {configureButton}
                            </DisabledReason>
                        ) : (
                            configureButton
                        )}
                    </Can>
                }
            />
            <div className="flex flex-col gap-6">
                <RateFigures />
                {/* 23px and 15px, because the Figma's padding includes the border. */}
                <section
                    aria-label="Plan billing rates"
                    className="border-border bg-card flex flex-col gap-5 rounded-xl border p-5.75 pb-3.75"
                >
                    {denied ? (
                        <AccessDeniedState />
                    ) : (
                        <>
                            <EffectiveDateFilter
                                value={range}
                                onChange={effective =>
                                    params.setFilters({ effective })
                                }
                            />
                            {rates?.length === 0 ? (
                                <NoRates
                                    blocked={blocked}
                                    onConfigure={openConfigure}
                                />
                            ) : (
                                <DataTable
                                    {...params.tableProps}
                                    embedded
                                    className="-mx-5.75"
                                    label="Plan billing rates"
                                    columns={columns}
                                    data={
                                        visible?.slice(
                                            start,
                                            start + PAGE_SIZE,
                                        ) ?? []
                                    }
                                    getRowId={rate => rate.id}
                                    getRowHref={rate =>
                                        `/billing/${rate.planId}`
                                    }
                                    totalPages={totalPages ?? 0}
                                    pageSize={PAGE_SIZE}
                                    alwaysShowPagination
                                    status={toTableStatus(query)}
                                    onRetry={() => void query.refetch()}
                                    empty={{
                                        icon: BanknoteSolidIcon,
                                        title: "No billing records yet",
                                    }}
                                />
                            )}
                        </>
                    )}
                </section>
            </div>

            <BillingRateDialog
                open={dialog.open}
                onOpenChange={open => setDialog(d => ({ ...d, open }))}
                plans={dialog.plans}
                onSave={configure}
                returnFocusTo={titleRef}
            >
                <ClashDialog {...actions.clashDialog} />
                <StartTodayDialog {...actions.startDialog} />
            </BillingRateDialog>
        </div>
    );
}

/** No rate exists at all: the Figma draws it without the table's borders. */
function NoRates({
    blocked,
    onConfigure,
}: {
    blocked: string | null;
    onConfigure: () => void;
}) {
    const configureButton = (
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
    );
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
                        {blocked ? (
                            <DisabledReason reason={blocked}>
                                {configureButton}
                            </DisabledReason>
                        ) : (
                            configureButton
                        )}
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
