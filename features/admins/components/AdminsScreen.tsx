"use client";

import * as React from "react";

import {
    DataTable,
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
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { adminName } from "@/features/admins/adminStatus";
import { AdminFormDialog } from "@/features/admins/components/AdminDialogs";
import { AdminFilters } from "@/features/admins/components/AdminFilters";
import { AdminStatusBadge } from "@/features/admins/components/AdminStatusBadge";
import { AdminEmptyIcon, PlusIcon } from "@/features/admins/icons";
import {
    ADMIN_ROLES_STUB,
    inviteAdminStub,
    useAdminsStub,
} from "@/features/admins/stubs/admins";
import type { PlatformAdminDetail } from "@/features/admins/types";
import { selectPortal, selectUser } from "@/features/auth/reducer/authSlice";
import { CellText, missing } from "@/features/billing/components/rateColumns";
import { Can } from "@/features/permissions/components/Can";
import type { Portal } from "@/lib/api/types";
import { formatDate, toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { useAppSelector } from "@/redux/hook";

const PAGE_SIZE = 10;

const TABS = [
    { value: "all", label: "All", status: null },
    { value: "active", label: "Active", status: "ACTIVE" },
    { value: "pending", label: "Pending Invitation", status: "INVITED" },
    { value: "suspended", label: "Suspended", status: "SUSPENDED" },
    { value: "deactivated", label: "Deactivated", status: "DEACTIVATED" },
] as const;

type AdminTab = (typeof TABS)[number]["value"];

const filtersFor = (portal: Portal) => ({
    from: tableFilter.isoDate(),
    to: tableFilter.isoDate(),
    roles: tableFilter.manyOf<string>(
        ADMIN_ROLES_STUB[portal].map(role => role.id),
    ), // STUB: becomes role ids from the roles query
});

/** Each portal has its own roles. */
const FILTERS = {
    PLATFORM: filtersFor("PLATFORM"),
    TENANT: filtersFor("TENANT"),
};

/** The Figma card: 20px padding with its border, 16px label. */
const CARD = {
    className: "p-4.75 shadow-xs",
    labelClassName: "text-base leading-[normal]",
    valueClassName: "leading-[normal] normal-nums",
};

/** 44px headers and 72px rows, as in the Figma. */
const CELL = "h-10.5 text-sm whitespace-nowrap [td&]:h-18 [td&]:py-0";

const COLUMNS: DataTableColumn<PlatformAdminDetail>[] = [
    {
        id: "name",
        header: "Admin Name",
        cell: ({ admin, avatarUrl }) => (
            <span className="flex items-center gap-3 text-base leading-5.25">
                <Avatar
                    name={adminName(admin)}
                    src={avatarUrl}
                    size="md"
                    decorative
                />
                {adminName(admin)}
            </span>
        ),
        rowLink: true,
        className: CELL,
    },
    {
        id: "email",
        header: "Email",
        cell: ({ admin }) => <CellText>{admin.email ?? missing}</CellText>,
        className: CELL,
    },
    {
        id: "role",
        header: "Admin Role",
        cell: ({ admin }) => <CellText>{admin.roleName ?? missing}</CellText>,
        className: CELL,
    },
    {
        id: "createdAt",
        header: "Date Added",
        cell: ({ admin }) => <CellText>{formatDate(admin.createdAt)}</CellText>,
        className: CELL,
    },
    {
        id: "status",
        header: "Status",
        cell: ({ admin }) => <AdminStatusBadge status={admin.status} />,
        className: CELL,
    },
];

/**
 * `/admins` is shared by both portals (spec 0004): Super Admins manage the
 * platform's admins here, and a tenant admin manages their organisation's.
 */
export function AdminsPageScreen() {
    const portal = useAppSelector(selectPortal);
    return portal && <AdminsScreen key={portal} portal={portal} />;
}

/**
 * Admin Management (spec 0028). Platform Figma nodes: 4604:139177 filled,
 * 4604:139122 empty, 4636:147900 filters open. Tenant: 4642:173265, 4642:173210
 * and 4642:173353. UI only. Reads the URL, so it sits inside Suspense.
 */
export function AdminsScreen({ portal }: { portal: Portal }) {
    const admins = useAdminsStub(portal); // STUB: becomes the directory and summary queries
    const user = useAppSelector(selectUser);
    const [adding, setAdding] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);
    const params = useTableParams<ReturnType<typeof filtersFor>, AdminTab>({
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS[portal],
    });

    const status = TABS.find(tab => tab.value === params.tab)?.status ?? null;
    const { from, to, roles } = params.filters;
    // STUB: the endpoint takes `status` and the page; the date and role filters are not in the contract yet.
    const visible = admins.filter(({ admin }) => {
        const day = toIsoDate(admin.createdAt);
        return (
            (!status || admin.status === status) &&
            (!from || day >= from) &&
            (!to || day <= to) &&
            (roles.length === 0 || roles.some(id => id === admin.roleId))
        );
    });
    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    const count = (wanted: string) =>
        admins.filter(({ admin }) => admin.status === wanted).length; // STUB: becomes the summary query

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                titleRef={titleRef}
                className="[&_h1]:leading-[normal] [&_h1]:font-bold [&>div]:items-center"
                title="Admin Management"
                description={
                    <span className="block text-base leading-[normal]">
                        Manage Super Admin accounts, assign roles and monitor
                        user access across the CareConnect platform.
                    </span>
                }
                actions={
                    <Can permission="ACCESS_MANAGEMENT.configure">
                        <Button
                            size="lg"
                            className="gap-2 text-base font-semibold"
                            onClick={() => setAdding(true)}
                        >
                            <PlusIcon
                                data-icon="inline-start"
                                className="size-6"
                            />
                            Add Admin
                        </Button>
                    </Can>
                }
            />

            <div className="flex flex-col gap-6">
                <MetricGroup>
                    <MetricCard
                        label="Total users"
                        value={admins.length}
                        {...CARD}
                    />
                    <MetricCard
                        label="Active"
                        value={count("ACTIVE")}
                        {...CARD}
                    />
                    <MetricCard
                        label="Pending invitations"
                        value={count("INVITED")}
                        {...CARD}
                    />
                </MetricGroup>

                {/* 23px, because the Figma's padding includes the border. */}
                <section
                    aria-label="Admins"
                    className="border-border bg-card rounded-xl border py-5.75"
                >
                    <SegmentTabs
                        label="Admin status"
                        tabs={TABS}
                        value={params.tab}
                        onValueChange={params.setTab}
                        className="px-5.75 **:data-[slot=tabs-list]:max-w-full **:data-[slot=tabs-list]:justify-start **:data-[slot=tabs-list]:overflow-x-auto **:data-[slot=tabs-list]:rounded-md **:data-[slot=tabs-list]:p-0 **:data-[slot=tabs-trigger]:px-2.75 **:data-[slot=tabs-trigger]:font-semibold"
                        actions={
                            <AdminFilters
                                portal={portal}
                                values={params.filters}
                                onApply={params.setFilters}
                            />
                        }
                    >
                        {admins.length === 0 ? (
                            <NoAdmins onAdd={() => setAdding(true)} />
                        ) : (
                            <DataTable
                                {...params.tableProps}
                                embedded
                                className="-mx-5.75 pb-4"
                                label="Admins"
                                columns={COLUMNS}
                                data={visible.slice(start, start + PAGE_SIZE)}
                                getRowId={({ admin }) => admin.id}
                                getRowHref={({ admin }) =>
                                    `/admins/${admin.id}`
                                }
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

            <Can permission="ACCESS_MANAGEMENT.configure">
                <AdminFormDialog
                    portal={portal}
                    open={adding}
                    onOpenChange={setAdding}
                    returnFocusTo={titleRef}
                    takenEmails={admins.flatMap(({ admin }) =>
                        admin.email ? [admin.email.toLowerCase()] : [],
                    )}
                    onSave={async input => {
                        await inviteAdminStub(
                            portal,
                            input,
                            user && { name: user.fullName, avatarUrl: null },
                        ); // STUB: becomes the invite mutation
                        notify.success(
                            "Admin added successfully",
                            "An invitation link has been sent to their email address.",
                        );
                    }}
                />
            </Can>
        </div>
    );
}

const EMPTY = {
    icon: AdminEmptyIcon,
    title: "No admin added yet",
    text: "No admin has been added yet. Add an admin to get started.",
};

/** No admin exists at all: the Figma draws it without the table's borders. */
function NoAdmins({ onAdd }: { onAdd: () => void }) {
    return (
        <div className="pb-4">
            <EmptyState
                size="panel"
                {...EMPTY}
                className="min-h-115 [&_p:last-child]:max-w-86.5"
                action={
                    <Can permission="ACCESS_MANAGEMENT.configure">
                        <Button
                            variant="secondary"
                            size="sm"
                            className="gap-2 px-2.75 font-semibold"
                            onClick={onAdd}
                        >
                            <PlusIcon
                                data-icon="inline-start"
                                className="size-5"
                            />
                            Add Admin
                        </Button>
                    </Can>
                }
            />
            <Pagination
                page={1}
                totalPages={1}
                onPageChange={() => {}}
                label="Admins pages"
                alwaysShow
                className="pt-3"
            />
        </div>
    );
}

/** Holds the page's shape while the URL is read. */
export function AdminsFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span role="status" className="sr-only">
                Loading admins
            </span>
            <Skeleton className="h-14 w-full max-w-3xl" />
            <div className="flex flex-col gap-6">
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-143 w-full" />
            </div>
        </div>
    );
}
