"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { SelectField } from "@/components/form/select-field";
import {
    DataTable,
    FiltersPopover,
    Pagination,
    SegmentTabs,
    tableFilter,
    TableSearch,
    toTableStatus,
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { EmptyState, QueryErrorState } from "@/components/patterns/states";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CellText, missing } from "@/features/billing/components/rateColumns";
import { PlusIcon } from "@/features/communication/components/icons";
import { UserGroupSolidIcon } from "@/features/dashboard/icons";
import { Can } from "@/features/permissions/components/Can";
import type { PermissionCheck } from "@/features/permissions/types";
import { usePlans } from "@/features/plans/hooks/usePlans";
import { tenantsQueries } from "@/features/tenants/api/tenantsQueries";
import { TenantStatusBadge } from "@/features/tenants/components/TenantBits";
import { hostOf, organizationTypeLabel } from "@/features/tenants/tenantLabels";
import type { Tenant } from "@/features/tenants/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 5;

/** The Figma's two list frames each leave one status out, so all four are here. */
const TABS = [
    { value: "all", label: "All", status: undefined },
    { value: "active", label: "Active", status: "ACTIVE" },
    { value: "inactive", label: "Inactive", status: "INACTIVE" },
    { value: "suspended", label: "Suspended", status: "SUSPENDED" },
    { value: "deactivated", label: "Deactivated", status: "DEACTIVATED" },
] as const;

type TenantTab = (typeof TABS)[number]["value"];

/** Provisioning chooses a plan, so it also needs to read them (AC-4). */
const PROVISION: PermissionCheck = {
    allOf: ["TENANT_MANAGEMENT.write", "SUBSCRIPTION_BILLING.read"],
};

/** The one filter the endpoint takes besides the status tab and the search. */
const FILTERS = { plan: tableFilter.id() };

/** The Figma card: 20px padding with its border, a 16px label, natural line heights. */
const CARD = {
    className: "p-4.75 shadow-xs",
    labelClassName: "text-base leading-[normal]",
    valueClassName: "leading-[normal] normal-nums",
    hintClassName: "leading-[normal]",
};

/** The Figma's tabs fill their 36px track, with 12px sides and semibold text. */
const FIGMA_TABS =
    "[&_[data-slot=tabs-list]]:h-9! [&_[data-slot=tabs-list]]:max-w-full [&_[data-slot=tabs-list]]:justify-start [&_[data-slot=tabs-list]]:overflow-x-auto [&_[data-slot=tabs-list]]:overflow-y-hidden [&_[data-slot=tabs-list]]:p-0 [&_[data-slot=tabs-trigger]]:-my-px [&_[data-slot=tabs-trigger]]:h-9 [&_[data-slot=tabs-trigger]]:px-2.75 [&_[data-slot=tabs-trigger]]:font-semibold";

/** 44px headers and 72px rows, as in the Figma. */
const CELL = "h-10.5 text-sm whitespace-nowrap [td&]:h-18 [td&]:py-0";

const EMPTY = {
    icon: UserGroupSolidIcon,
    title: "No tenants yet",
    text: "There are no tenant organisations to display yet. Newly provisioned tenants will appear here once they are added.",
};

/** Breaks a long address before its dots, as in the Figma. */
function Host({ tenant }: { tenant: Tenant }) {
    const host = hostOf(tenant);
    if (!host) return missing;
    return (
        <i className="wrap-break-word">
            {host.split(".").map((part, index) => (
                <React.Fragment key={index}>
                    {index > 0 && (
                        <>
                            <wbr />.
                        </>
                    )}
                    {part}
                </React.Fragment>
            ))}
        </i>
    );
}

const COLUMNS: DataTableColumn<Tenant>[] = [
    {
        id: "organization",
        header: "Organization",
        cell: tenant => (
            <span className="block text-base leading-5.25 font-medium">
                {tenant.name}
            </span>
        ),
        secondary: tenant => (
            <span className="block leading-4.5">{tenant.reference}</span>
        ),
        rowLink: true,
        className: `${CELL} min-w-66 [td&]:whitespace-normal`,
    },
    {
        id: "organizationType",
        header: "Org. Type",
        cell: tenant => (
            <CellText>
                {organizationTypeLabel(tenant.organizationType) ?? missing}
            </CellText>
        ),
        className: CELL,
    },
    {
        id: "subdomain",
        header: "Subdomain",
        cell: tenant => (
            <CellText>
                <Host tenant={tenant} />
            </CellText>
        ),
        className: `${CELL} min-w-40 [td&]:whitespace-normal`,
    },
    {
        id: "contact",
        header: "Primary Contact",
        cell: tenant => <CellText>{tenant.contactName ?? missing}</CellText>,
        className: CELL,
    },
    {
        id: "plan",
        header: "Plan",
        cell: tenant => <CellText>{tenant.planName ?? missing}</CellText>,
        className: CELL,
    },
    {
        id: "status",
        header: "Status",
        cell: tenant => <TenantStatusBadge status={tenant.status} />,
        className: CELL,
    },
];

const FIGURES = [
    {
        key: "total",
        label: "Total tenants",
        hint: "All registered organizations",
    },
    {
        key: "active",
        label: "Active tenants",
        hint: "Currently using the platform",
    },
    { key: "inactive", label: "Inactive tenants", hint: "Not yet activated" },
    {
        key: "suspended",
        label: "Suspended tenants",
        hint: "Access currently restricted",
    },
] as const;

function TenantFigures() {
    const query = useQuery(tenantsQueries.summary());
    if (query.isError && !query.data)
        return (
            <section
                aria-label="Tenant figures"
                className="border-border bg-card rounded-xl border"
            >
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title="Could not load the tenant figures"
                    className="py-8"
                />
            </section>
        );
    return (
        <MetricGroup className="lg:grid-cols-2 xl:grid-cols-4">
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
 * Tenant Management, on the platform portal (spec 0029, Figma nodes
 * 4604:117913 filled and 4604:118019 empty): every organisation on
 * CareConnect. The API filters and pages. Reads the URL, so it sits inside
 * Suspense.
 */
export function TenantsScreen() {
    const params = useTableParams<typeof FILTERS, TenantTab>({
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });
    const status = TABS.find(tab => tab.value === params.tab)?.status;
    const { allowed: canFilter, plans } = usePlans();
    // A shared link may hold a plan for an admin who cannot see that filter.
    const plan = canFilter ? params.filters.plan : undefined;
    const hasActiveFilters = canFilter
        ? params.hasActiveFilters
        : params.tab !== "all";
    const { draft, search, onChange, clear } = useTableSearch(params);
    const query = useQuery(
        tenantsQueries.list({
            ...(status ? { status } : {}),
            ...(plan ? { plan } : {}),
            ...(search ? { search } : {}),
            page: params.page - 1,
            size: PAGE_SIZE,
        }),
    );

    const totalPages = query.data?.totalPages;
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);
    const none =
        query.data?.totalItems === 0 &&
        !query.isPlaceholderData && // Those may be the last search's rows.
        !hasActiveFilters &&
        !search;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                className="[&_h1]:leading-[normal] [&_h1]:font-bold [&>div]:items-center"
                title="Tenant Management"
                description={
                    <span className="block text-base leading-[normal]">
                        Provision and manage care organizations registered on
                        the CareConnect platform
                    </span>
                }
                actions={
                    <Can permission={PROVISION}>
                        <Link
                            href="/tenants/new"
                            className={cn(
                                buttonVariants({ size: "lg" }),
                                "gap-2 text-base font-semibold",
                            )}
                        >
                            <PlusIcon aria-hidden="true" className="size-6" />
                            Provision New Tenant
                        </Link>
                    </Can>
                }
            />
            <div className="flex flex-col gap-6">
                <TenantFigures />
                {/* 23px and 15px, because the Figma's padding includes the border. */}
                <section
                    aria-label="Tenants"
                    className="border-border bg-card rounded-xl border pt-5.75 pb-3.75 shadow-xs"
                >
                    <SegmentTabs
                        label="Tenant status"
                        tabs={TABS}
                        value={params.tab}
                        onValueChange={params.setTab}
                        className={`px-5.75 ${FIGMA_TABS}`}
                        actions={
                            <>
                                {/* ASSUMED: what the API's search looks at. */}
                                <TableSearch
                                    label="Search tenants"
                                    placeholder="Search by name or tenant ID"
                                    value={draft}
                                    onChange={onChange}
                                />
                                {canFilter && (
                                    <FiltersPopover
                                        values={params.filters}
                                        defaults={params.defaultFilters}
                                        activeCount={params.activeFilterCount}
                                        onApply={params.setFilters}
                                    >
                                        {formik => (
                                            <SelectField
                                                label="Subscription plan"
                                                placeholder="Any plan"
                                                options={plans.flatMap(
                                                    ({ code, name }) =>
                                                        code
                                                            ? [
                                                                  {
                                                                      value: code,
                                                                      label: name,
                                                                  },
                                                              ]
                                                            : [],
                                                )}
                                                field={formik.getFieldProps(
                                                    "plan",
                                                )}
                                                meta={formik.getFieldMeta(
                                                    "plan",
                                                )}
                                                helpers={formik.getFieldHelpers(
                                                    "plan",
                                                )}
                                            />
                                        )}
                                    </FiltersPopover>
                                )}
                            </>
                        }
                    >
                        {none ? (
                            <NoTenants />
                        ) : (
                            <DataTable
                                {...params.tableProps}
                                embedded
                                className="-mx-5.75"
                                label="Tenants"
                                columns={COLUMNS}
                                data={query.data?.items ?? []}
                                getRowId={tenant => tenant.id}
                                getRowHref={tenant =>
                                    `/tenants/${encodeURIComponent(tenant.id)}`
                                }
                                totalPages={totalPages ?? 0}
                                pageSize={PAGE_SIZE}
                                alwaysShowPagination
                                status={toTableStatus(query)}
                                onRetry={() => void query.refetch()}
                                empty={EMPTY}
                                hasActiveFilters={
                                    hasActiveFilters || search !== ""
                                }
                                onClearFilters={() => {
                                    clear();
                                    void params.clearAll();
                                }}
                                viewKey={`${params.viewKey}|${search}`}
                            />
                        )}
                    </SegmentTabs>
                </section>
            </div>
        </div>
    );
}

/** No tenant exists at all: the Figma draws it without the table's borders. */
function NoTenants() {
    return (
        <div>
            <EmptyState
                size="panel"
                {...EMPTY}
                className="min-h-101"
                action={
                    <Can permission={PROVISION}>
                        <Link
                            href="/tenants/new"
                            className={cn(
                                buttonVariants({
                                    variant: "secondary",
                                    size: "sm",
                                }),
                                "mt-3 font-semibold",
                            )}
                        >
                            <PlusIcon aria-hidden="true" className="size-5" />
                            Provision Tenant
                        </Link>
                    </Can>
                }
            />
            <Pagination
                page={1}
                totalPages={1}
                onPageChange={() => {}}
                label="Tenants pages"
                alwaysShow
                className="pt-3"
            />
        </div>
    );
}

/** Holds the page's shape while the URL is read. */
export function TenantsFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span role="status" className="sr-only">
                Loading tenants
            </span>
            <Skeleton className="h-14 w-full max-w-3xl" />
            <Skeleton className="h-34 w-full" />
            <Skeleton className="h-136 w-full" />
        </div>
    );
}
