"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PlusIcon } from "lucide-react";

import { SelectField } from "@/components/form/select-field";
import {
    DataTable,
    FiltersPopover,
    Pagination,
    SegmentTabs,
    tableFilter,
    toTableStatus,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { AccessDeniedState, EmptyState } from "@/components/patterns/states";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { platformDashboardQueries } from "@/features/dashboard/api/platformDashboardQueries";
import {
    DashboardPanel,
    ViewAllLink,
} from "@/features/dashboard/components/platform/DashboardPanel";
import { UserGroupSolidIcon } from "@/features/dashboard/icons";
import type {
    PlatformTenantStatus,
    TenantOverviewRow,
} from "@/features/dashboard/types";
import { Can } from "@/features/permissions/components/Can";
import { useCan } from "@/features/permissions/hooks/useCan";
import type { PermissionCheck } from "@/features/permissions/types";
import { usePlans } from "@/features/plans/hooks/usePlans";
import { isAccessDenied } from "@/lib/api/errors";
import {
    formatActivityTime,
    formatDate,
    formatNumber,
    humanizeEnum,
} from "@/lib/format";
import { cn } from "@/lib/utils";

/** Five rows per page, as in the Figma. */
const PAGE_SIZE = 5;

const TABS = [
    { value: "all", label: "All", status: undefined },
    { value: "active", label: "Active", status: "ACTIVE" },
    { value: "suspended", label: "Suspended", status: "SUSPENDED" },
] as const;

type TenantTab = (typeof TABS)[number]["value"];

/** A plan code. */
const FILTERS = { plan: tableFilter.id() };

/** What `/tenants/new` needs: provisioning chooses a plan, so it reads them. */
const PROVISION: PermissionCheck = {
    allOf: ["TENANT_MANAGEMENT.write", "SUBSCRIPTION_BILLING.read"],
};

/** Tones follow docs/design.md (Tone meanings), not the Figma colours. */
const STATUS_TONE: Record<PlatformTenantStatus, BadgeTone> = {
    ACTIVE: "success",
    INACTIVE: "neutral",
    SUSPENDED: "danger",
    DEACTIVATED: "neutral",
};

/** The Figma sets this table's cells at 16px. */
function CellText({ children }: { children: React.ReactNode }) {
    return <span className="block text-base leading-[normal]">{children}</span>;
}

const missing = (
    <>
        <span aria-hidden="true">–</span>
        <span className="sr-only">Not available</span>
    </>
);

/** 14px headers, and one line per cell so the name column gives way first. */
const NOWRAP = "text-sm whitespace-nowrap";

const COLUMNS: DataTableColumn<TenantOverviewRow>[] = [
    {
        id: "organization",
        header: "Organization",
        cell: row => <CellText>{row.tenant.name}</CellText>,
        secondary: row => (
            <span className="block leading-[normal]">
                {row.tenant.reference}
            </span>
        ),
        rowLink: true,
        className: "min-w-50 text-sm",
    },
    {
        id: "status",
        header: "Status",
        cell: row => (
            <Badge
                tone={STATUS_TONE[row.tenant.status]}
                dot
                className="font-semibold"
            >
                {humanizeEnum(row.tenant.status)}
            </Badge>
        ),
        className: NOWRAP,
    },
    {
        id: "plan",
        header: "Plan",
        cell: row => <CellText>{row.tenant.planName ?? missing}</CellText>,
        className: NOWRAP,
    },
    {
        id: "patients",
        header: "Patients",
        cell: row => <CellText>{formatNumber(row.patients)}</CellText>,
        className: NOWRAP,
    },
    {
        id: "carers",
        header: "Carers",
        cell: row => <CellText>{formatNumber(row.carers)}</CellText>,
        className: NOWRAP,
    },
    {
        id: "visitsToday",
        header: "Visits Today",
        cell: row => <CellText>{formatNumber(row.visitsToday)}</CellText>,
        className: NOWRAP,
    },
    {
        id: "renewal",
        header: "Renewal",
        cell: row => (
            <CellText>
                {row.tenant.renewalDate
                    ? formatDate(row.tenant.renewalDate)
                    : missing}
            </CellText>
        ),
        className: NOWRAP,
    },
    {
        id: "lastActivity",
        header: "Last Activity",
        cell: row => (
            <CellText>
                {row.lastActivityAt
                    ? formatActivityTime(row.lastActivityAt)
                    : missing}
            </CellText>
        ),
        className: NOWRAP,
    },
];

type TenantOverviewPanelProps = {
    /** The dashboard's refresh interval, once the API has sent it. */
    refreshMinutes: number | undefined;
};

/** Every tenant with its plan, size and activity. */
export function TenantOverviewPanel({
    refreshMinutes,
}: TenantOverviewPanelProps) {
    return (
        <DashboardPanel
            title="Tenant Overview"
            action={
                <Can permission="TENANT_MANAGEMENT.read">
                    <ViewAllLink href="/tenants" of="tenants" />
                </Can>
            }
            className="pb-3.75 shadow-none"
        >
            <React.Suspense fallback={<TableFallback />}>
                <TenantOverviewTable refreshMinutes={refreshMinutes} />
            </React.Suspense>
        </DashboardPanel>
    );
}

/**
 * Reads tab, filter and page from the URL, so it sits inside Suspense. The API
 * filters and pages.
 */
function TenantOverviewTable({ refreshMinutes }: TenantOverviewPanelProps) {
    const canOpenTenants = useCan("TENANT_MANAGEMENT.read");
    const params = useTableParams<typeof FILTERS, TenantTab>({
        prefix: "tenants",
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });

    const tab = TABS.find(({ value }) => value === params.tab);
    const { allowed: canFilter, plans } = usePlans();
    // A shared link may hold a plan for an admin who cannot see that filter.
    const plan = canFilter ? params.filters.plan : undefined;
    const hasActiveFilters = canFilter
        ? params.hasActiveFilters
        : params.tab !== "all";
    const query = useQuery(
        platformDashboardQueries.tenants(
            {
                ...(tab?.status ? { status: tab.status } : {}),
                ...(plan ? { plan } : {}),
                page: params.page - 1,
                size: PAGE_SIZE,
            },
            refreshMinutes,
        ),
    );

    const totalPages = query.data?.totalPages;
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);

    // A failed refresh keeps the rows already shown, as the figures do. The
    // busy bar marks a new page, not the silent refresh.
    const status = toTableStatus({
        ...query,
        isError: query.isError && query.data === undefined,
        isFetching:
            query.isFetching &&
            (query.isPlaceholderData || query.data === undefined),
    });
    const none =
        query.data?.totalItems === 0 &&
        !query.isPlaceholderData && // Those may be the last tab's rows.
        !hasActiveFilters;

    if (query.isError && isAccessDenied(query.error))
        return <AccessDeniedState />;

    return (
        <SegmentTabs
            label="Tenant status"
            tabs={TABS}
            value={params.tab}
            onValueChange={params.setTab}
            className="[&_[data-slot=tabs-list]]:h-9!"
            actions={
                canFilter && (
                    <FiltersPopover
                        values={params.filters}
                        defaults={params.defaultFilters}
                        activeCount={params.activeFilterCount}
                        onApply={params.setFilters}
                    >
                        {formik => (
                            <SelectField
                                label="Plan"
                                placeholder="All plans"
                                options={plans.flatMap(({ code, name }) =>
                                    code ? [{ value: code, label: name }] : [],
                                )}
                                field={formik.getFieldProps("plan")}
                                meta={formik.getFieldMeta("plan")}
                                helpers={formik.getFieldHelpers("plan")}
                            />
                        )}
                    </FiltersPopover>
                )
            }
        >
            {none ? (
                <NoTenants />
            ) : (
                <DataTable
                    embedded
                    className="-mx-5.75"
                    label="Tenant overview"
                    columns={COLUMNS}
                    data={query.data?.items ?? []}
                    getRowId={row => row.tenant.id}
                    getRowHref={
                        canOpenTenants
                            ? row =>
                                  `/tenants/${encodeURIComponent(row.tenant.id)}`
                            : undefined
                    }
                    page={params.page}
                    totalPages={totalPages ?? 0}
                    onPageChange={params.setPage}
                    pageSize={PAGE_SIZE}
                    alwaysShowPagination
                    sort={null}
                    onSortChange={() => {}}
                    status={status}
                    onRetry={() => void query.refetch()}
                    empty={{
                        icon: UserGroupSolidIcon,
                        title: "No tenants yet",
                    }}
                    hasActiveFilters={hasActiveFilters}
                    onClearFilters={params.clearAll}
                    viewKey={params.viewKey}
                />
            )}
        </SegmentTabs>
    );
}

/** No tenant exists at all: the Figma draws it without the table's borders. */
function NoTenants() {
    return (
        <>
            <EmptyState
                size="panel"
                icon={UserGroupSolidIcon}
                title="No tenants yet"
                text="Tenant organisations will appear here once they have been provisioned on the CareConnect platform."
                action={
                    <Can permission={PROVISION}>
                        <Link
                            href="/tenants/new"
                            className={cn(
                                buttonVariants({
                                    variant: "secondary",
                                    size: "sm",
                                }),
                                "font-semibold",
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
                label="Tenant overview pages"
                alwaysShow
                className="pt-3"
            />
        </>
    );
}

function TableFallback() {
    return (
        <div aria-busy="true">
            <span role="status" className="sr-only">
                Loading tenants
            </span>
            <Skeleton className="h-125 w-full" />
        </div>
    );
}
