"use client";

import * as React from "react";
import Link from "next/link";

import { SelectField } from "@/components/form/select-field";
import {
    DataTable,
    FiltersPopover,
    Pagination,
    SegmentTabs,
    tableFilter,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CellText, missing } from "@/features/billing/components/rateColumns";
import { PlusIcon } from "@/features/communication/components/icons";
import { UserGroupSolidIcon } from "@/features/dashboard/icons";
import { Can } from "@/features/permissions/components/Can";
import { PLANS_STUB } from "@/features/plans/stubs/plans";
import { TenantStatusBadge } from "@/features/tenants/components/TenantBits";
import {
    tenantCountsStub,
    useTenantsStub,
} from "@/features/tenants/stubs/tenants";
import { hostOf, organizationTypeLabel } from "@/features/tenants/tenantLabels";
import type { Tenant } from "@/features/tenants/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 5;

/** The Figma's two list frames each leave one status out, so all four are here. */
const TABS = [
    { value: "all", label: "All", status: null },
    { value: "active", label: "Active", status: "ACTIVE" },
    { value: "inactive", label: "Inactive", status: "INACTIVE" },
    { value: "suspended", label: "Suspended", status: "SUSPENDED" },
    { value: "deactivated", label: "Deactivated", status: "DEACTIVATED" },
] as const;

type TenantTab = (typeof TABS)[number]["value"];

/** The one filter the endpoint takes besides the status tab and a search. */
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

/**
 * Tenant Management, on the platform portal (spec 0029, Figma nodes
 * 4604:117913 filled and 4604:118019 empty): every organisation on
 * CareConnect. UI only. Reads the URL, so it sits inside Suspense.
 */
export function TenantsScreen() {
    const records = useTenantsStub(); // STUB: becomes the tenant directory query
    const counts = tenantCountsStub(records); // STUB: becomes the tenant summary query
    const tenants = records.map(record => record.tenant);
    const params = useTableParams<typeof FILTERS, TenantTab>({
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });

    const status = TABS.find(tab => tab.value === params.tab)?.status ?? null;
    const { plan } = params.filters;
    const visible = tenants.filter(
        tenant =>
            (!status || tenant.status === status) &&
            (!plan || tenant.planCode === plan),
    ); // STUB: the endpoint takes `status`, `plan` and the page
    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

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
                    <Can permission="TENANT_MANAGEMENT.write">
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
                <MetricGroup className="lg:grid-cols-2 xl:grid-cols-4">
                    <MetricCard
                        label="Total tenants"
                        value={counts.total}
                        hint="All registered organizations"
                        {...CARD}
                    />
                    <MetricCard
                        label="Active tenants"
                        value={counts.active}
                        hint="Currently using the platform"
                        {...CARD}
                    />
                    <MetricCard
                        label="Inactive tenants"
                        value={counts.inactive}
                        hint="Not yet activated"
                        {...CARD}
                    />
                    <MetricCard
                        label="Suspended tenants"
                        value={counts.suspended}
                        hint="Access currently restricted"
                        {...CARD}
                    />
                </MetricGroup>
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
                                        options={PLANS_STUB.flatMap(
                                            ({ code, name }) =>
                                                code
                                                    ? [
                                                          {
                                                              value: code,
                                                              label: name,
                                                          },
                                                      ]
                                                    : [],
                                        )} // STUB: becomes the plans query
                                        field={formik.getFieldProps("plan")}
                                        meta={formik.getFieldMeta("plan")}
                                        helpers={formik.getFieldHelpers("plan")}
                                    />
                                )}
                            </FiltersPopover>
                        }
                    >
                        {tenants.length === 0 ? (
                            <NoTenants />
                        ) : (
                            <DataTable
                                {...params.tableProps}
                                embedded
                                className="-mx-5.75"
                                label="Tenants"
                                columns={COLUMNS}
                                data={visible.slice(start, start + PAGE_SIZE)}
                                getRowId={tenant => tenant.id}
                                getRowHref={tenant => `/tenants/${tenant.id}`}
                                totalPages={totalPages}
                                pageSize={PAGE_SIZE}
                                alwaysShowPagination
                                status="success" // STUB: becomes toTableStatus(query)
                                onRetry={() => {}} // STUB: becomes the query's refetch
                                empty={EMPTY}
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
                    <Can permission="TENANT_MANAGEMENT.write">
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
