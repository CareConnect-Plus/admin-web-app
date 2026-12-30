"use client";

import * as React from "react";
import Link from "next/link";
import { PlusIcon } from "lucide-react";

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
import { EmptyState } from "@/components/patterns/states";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
    { value: "all", label: "All" },
    { value: "active", label: "Active", status: "ACTIVE" },
    { value: "suspended", label: "Suspended", status: "SUSPENDED" },
] as const;

type TenantTab = (typeof TABS)[number]["value"];

const PLAN_CODES = ["STARTER", "PROFESSIONAL", "ENTERPRISE"] as const; // STUB: becomes the configured plans

const FILTERS = { plan: tableFilter.oneOf(PLAN_CODES) };

const PLAN_OPTIONS = PLAN_CODES.map(code => ({
    value: code,
    label: humanizeEnum(code),
}));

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

/** Every tenant with its plan, size and activity. */
export function TenantOverviewPanel({
    rows,
}: {
    rows: readonly TenantOverviewRow[];
}) {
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
                <TenantOverviewTable rows={rows} />
            </React.Suspense>
        </DashboardPanel>
    );
}

/**
 * Reads tab, filter and page from the URL, so it sits inside Suspense.
 *
 * STUB: rows are filtered and paged here; the endpoint takes `status`, `plan`,
 * `page` and `size` instead.
 */
function TenantOverviewTable({ rows }: { rows: readonly TenantOverviewRow[] }) {
    const params = useTableParams<typeof FILTERS, TenantTab>({
        prefix: "tenants",
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });

    const tab = TABS.find(t => t.value === params.tab);
    const { plan } = params.filters;
    const visible = rows.filter(({ tenant }) => {
        if (tab && "status" in tab && tenant.status !== tab.status) {
            return false;
        }
        return !plan || tenant.planCode === plan;
    });

    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    return (
        <SegmentTabs
            label="Tenant status"
            tabs={TABS}
            value={params.tab}
            onValueChange={params.setTab}
            className="[&_[data-slot=tabs-list]]:h-9!"
            actions={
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
                            options={PLAN_OPTIONS}
                            field={formik.getFieldProps("plan")}
                            meta={formik.getFieldMeta("plan")}
                            helpers={formik.getFieldHelpers("plan")}
                        />
                    )}
                </FiltersPopover>
            }
        >
            {rows.length === 0 ? (
                <NoTenants />
            ) : (
                <DataTable
                    embedded
                    className="-mx-5.75"
                    label="Tenant overview"
                    columns={COLUMNS}
                    data={visible.slice(start, start + PAGE_SIZE)}
                    getRowId={row => row.tenant.id}
                    // STUB: opens the section until the tenant detail page exists.
                    getRowHref={() => "/tenants"}
                    page={params.page}
                    totalPages={totalPages}
                    onPageChange={params.setPage}
                    pageSize={PAGE_SIZE}
                    alwaysShowPagination
                    sort={null}
                    onSortChange={() => {}}
                    status="success" // STUB: becomes toTableStatus(query)
                    onRetry={() => {}} // STUB: becomes the query's refetch
                    empty={{
                        icon: UserGroupSolidIcon,
                        title: "No tenants yet",
                    }}
                    hasActiveFilters={params.hasActiveFilters}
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
                    <Can permission="TENANT_MANAGEMENT.write">
                        {/* STUB: becomes the Provision Tenant page once it exists. */}
                        <Link
                            href="/tenants"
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
