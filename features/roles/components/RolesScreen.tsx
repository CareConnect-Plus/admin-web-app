"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { MonitorCogIcon, PlusIcon } from "lucide-react";

import { TextField } from "@/components/form/text-field";
import {
    FiltersPopover,
    Pagination,
    SegmentTabs,
    tableFilter,
    useTableParams,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import {
    EmptyState,
    NoResults,
    ProgressBar,
    QueryErrorState,
} from "@/components/patterns/states";
import { buttonVariants } from "@/components/ui/button";
import { Can } from "@/features/permissions/components/Can";
import type { RoleStatusFilter } from "@/features/roles/api/rolesApi";
import { rolesQueries } from "@/features/roles/api/rolesQueries";
import { RoleCard } from "@/features/roles/components/RoleCard";
import { RoleCardSkeleton } from "@/features/roles/components/RoleCardSkeleton";
import { RolesSummary } from "@/features/roles/components/RolesSummary";
import { ROLES_CONFIGURE } from "@/features/roles/status";
import type { RoleCard as RoleCardData } from "@/features/roles/types";
import type { Page } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/** 3 per row, 3 rows (spec 0007 AC-2). */
export const ROLES_PAGE_SIZE = 9;

const TABS = [
    { value: "all", label: "All" },
    { value: "active", label: "Active" },
    { value: "inactive", label: "Inactive" },
] as const;

type Tab = (typeof TABS)[number]["value"];

const STATUS_BY_TAB: Record<Tab, RoleStatusFilter> = {
    all: "ALL",
    active: "ACTIVE",
    inactive: "INACTIVE",
};

const FILTERS = { search: tableFilter.text() };

/** The page's Create Role button, for admins who may configure access. */
function CreateRoleLink({ variant }: { variant: "header" | "empty" }) {
    return (
        <Can permission={ROLES_CONFIGURE}>
            <Link
                href="/roles/new"
                className={cn(
                    variant === "header"
                        ? buttonVariants({ size: "lg" })
                        : buttonVariants({ variant: "secondary", size: "sm" }),
                    variant === "header" ? "text-base" : "rounded-full",
                )}
            >
                <PlusIcon
                    data-icon="inline-start"
                    aria-hidden="true"
                    className={variant === "header" ? "size-6!" : undefined}
                />
                Create Role
            </Link>
        </Can>
    );
}

/**
 * Roles & Permissions (spec 0007 AC-1 to AC-4): stat cards, status tabs, a
 * search in the Filters popover, and a paged grid of role cards. Tab, search
 * and page live in the URL.
 */
export function RolesScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Roles & Permissions"
                description="Manage roles and control what users can access"
                actions={<CreateRoleLink variant="header" />}
            />
            <div className="flex flex-col gap-6">
                <RolesSummary />
                <React.Suspense fallback={<RoleGridSkeleton />}>
                    <RoleList />
                </React.Suspense>
            </div>
        </div>
    );
}

function RoleGridSkeleton() {
    return (
        <div
            aria-busy="true"
            className="grid gap-6 md:grid-cols-2 xl:grid-cols-3"
        >
            <span className="sr-only" role="status">
                Loading roles
            </span>
            <RoleCardSkeleton />
            <RoleCardSkeleton />
            <RoleCardSkeleton />
        </div>
    );
}

function RoleList() {
    const params = useTableParams({
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });
    const search = params.filters.search;

    const query = useQuery(
        rolesQueries.list({
            status: STATUS_BY_TAB[params.tab],
            search: search || undefined,
            page: params.page - 1,
            size: ROLES_PAGE_SIZE,
        }),
    );

    const totalPages = query.data?.totalPages;
    const { clampPage } = params;
    React.useEffect(() => {
        if (totalPages !== undefined) clampPage(totalPages);
    }, [totalPages, clampPage]);

    const clearSearch = () => params.clearAll();

    return (
        <SegmentTabs
            label="Role status"
            tabs={TABS}
            value={params.tab}
            onValueChange={params.setTab}
            actions={
                <FiltersPopover
                    values={params.filters}
                    defaults={params.defaultFilters}
                    activeCount={params.activeFilterCount}
                    onApply={params.setFilters}
                    title="Filter roles"
                >
                    {formik => (
                        <TextField
                            label="Search roles"
                            type="search"
                            placeholder="Name or description"
                            autoComplete="off"
                            field={formik.getFieldProps("search")}
                            meta={formik.getFieldMeta("search")}
                        />
                    )}
                </FiltersPopover>
            }
        >
            <RoleListBody
                query={query}
                isFiltered={params.hasActiveFilters}
                page={params.page}
                onPageChange={params.setPage}
                onClearSearch={clearSearch}
            />
        </SegmentTabs>
    );
}

type ListQuery = UseQueryResult<Page<RoleCardData>>;

function RoleListBody({
    query,
    isFiltered,
    page,
    onPageChange,
    onClearSearch,
}: {
    query: ListQuery;
    isFiltered: boolean;
    page: number;
    onPageChange: (page: number) => void;
    onClearSearch: () => void;
}) {
    if (query.isPending) return <RoleGridSkeleton />;

    if (query.isError) {
        return (
            <div className="border-border bg-card rounded-xl border shadow-xs">
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title="We could not load the roles"
                />
            </div>
        );
    }

    const { items, totalItems, totalPages } = query.data;
    const refetching = query.isPlaceholderData;

    if (totalItems === 0) {
        return (
            <div className="flex flex-col gap-3">
                <div className="border-border bg-card flex min-h-[404px] items-center justify-center rounded-xl border shadow-xs">
                    {isFiltered ? (
                        <NoResults
                            onClearFilters={onClearSearch}
                            clearLabel="Clear search"
                        />
                    ) : (
                        <EmptyState
                            icon={MonitorCogIcon}
                            title="No roles yet"
                            text="Create a role to define permissions and control what users can access within your organization."
                            action={<CreateRoleLink variant="empty" />}
                        />
                    )}
                </div>
                {/* The Figma empty frame keeps the paging row, both buttons off. */}
                <Pagination
                    page={1}
                    totalPages={1}
                    onPageChange={onPageChange}
                    label="Roles pages"
                    alwaysShow
                    className="pt-3 pb-4"
                />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-3">
            <div aria-busy={refetching || undefined} className="relative">
                {refetching && <ProgressBar className="-top-3 rounded-full" />}
                <ul
                    aria-label="Roles"
                    className="grid gap-6 md:grid-cols-2 xl:grid-cols-3"
                >
                    {items.map(role => (
                        <li key={role.id} className="min-w-0">
                            <RoleCard role={role} />
                        </li>
                    ))}
                </ul>
            </div>
            <p className="sr-only" role="status">
                {refetching
                    ? "Loading roles"
                    : `Showing ${items.length} of ${totalItems} roles`}
            </p>
            {/* The Figma keeps the paging row on a single page too. */}
            <Pagination
                page={page}
                totalPages={totalPages}
                onPageChange={onPageChange}
                label="Roles pages"
                alwaysShow
                className="pt-3 pb-4"
            />
        </div>
    );
}
