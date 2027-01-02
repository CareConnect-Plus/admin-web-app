"use client";

import * as React from "react";

import {
    DataTable,
    Pagination,
    SegmentTabs,
    type DataTableColumn,
    type TableStatus,
} from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { adminName } from "@/features/admins/adminStatus";
import { AdminFormDialog } from "@/features/admins/components/AdminDialogs";
import { AdminFilters } from "@/features/admins/components/AdminFilters";
import { AdminStatusBadge } from "@/features/admins/components/AdminStatusBadge";
import { AdminEmptyIcon, PlusIcon } from "@/features/admins/icons";
import type { AdminFormInput } from "@/features/admins/hooks/useAdminFormController";
import type { RoleChoices } from "@/features/admins/hooks/useAdminRoles";
import {
    ADMIN_TABS,
    type AdminsParams,
} from "@/features/admins/hooks/useAdminsParams";
import { ADMINS_PAGE_SIZE } from "@/features/admins/rules";
import type { AdminCards, PlatformAdmin } from "@/features/admins/types";
import { CellText, missing } from "@/features/billing/components/rateColumns";
import { Can } from "@/features/permissions/components/Can";
import type { Portal } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import type { SaveResult } from "@/lib/saving";

/** The Figma card: 20px padding with its border, 16px label. */
const CARD = {
    className: "p-4.75 shadow-xs",
    labelClassName: "text-base leading-[normal]",
    valueClassName: "leading-[normal] normal-nums",
};

/** 44px headers and 72px rows, as in the Figma. */
const CELL = "h-10.5 text-sm whitespace-nowrap [td&]:h-18 [td&]:py-0";

const COLUMNS: DataTableColumn<PlatformAdmin>[] = [
    {
        id: "name",
        header: "Admin Name",
        cell: admin => (
            <span className="flex items-center gap-3 text-base leading-5.25">
                <Avatar
                    name={adminName(admin)}
                    src={admin.avatarUrl}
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
        cell: admin => <CellText>{admin.email ?? missing}</CellText>,
        className: CELL,
    },
    {
        id: "role",
        header: "Admin Role",
        cell: admin => <CellText>{admin.roleName ?? missing}</CellText>,
        className: CELL,
    },
    {
        id: "createdAt",
        header: "Date Added",
        cell: admin => <CellText>{formatDate(admin.createdAt)}</CellText>,
        className: CELL,
    },
    {
        id: "status",
        header: "Status",
        cell: admin => <AdminStatusBadge status={admin.status} />,
        className: CELL,
    },
];

/**
 * Admin Management (spec 0028), as both portals show it. Platform Figma nodes:
 * 4604:139177 filled, 4604:139122 empty, 4636:147900 filters open. Tenant:
 * 4642:173265, 4642:173210 and 4642:173353.
 */
export function AdminsView({
    portal,
    params,
    notice,
    figures,
    table,
    none,
    roles,
    takenEmails,
    onInvite,
}: {
    portal: Portal;
    params: AdminsParams;
    /** Says when what is on screen may be old. */
    notice?: React.ReactNode;
    figures: React.ReactNode;
    table: {
        rows: readonly PlatformAdmin[];
        /** Missing until the first page has loaded. */
        totalPages: number | undefined;
        status: TableStatus;
        onRetry: () => void;
    };
    /** True when no admin exists at all, whatever the filters. */
    none: boolean;
    roles: RoleChoices;
    takenEmails?: readonly string[];
    onInvite: (input: AdminFormInput) => Promise<SaveResult>;
}) {
    const [adding, setAdding] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);
    const { totalPages } = table;
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);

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

            {notice}

            <div className="flex flex-col gap-6">
                {figures}

                {/* 23px, because the Figma's padding includes the border. */}
                <section
                    aria-label="Admins"
                    className="border-border bg-card rounded-xl border py-5.75"
                >
                    <SegmentTabs
                        label="Admin status"
                        tabs={ADMIN_TABS}
                        value={params.tab}
                        onValueChange={params.setTab}
                        className="px-5.75 **:data-[slot=tabs-list]:max-w-full **:data-[slot=tabs-list]:justify-start **:data-[slot=tabs-list]:overflow-x-auto **:data-[slot=tabs-list]:rounded-md **:data-[slot=tabs-list]:p-0 **:data-[slot=tabs-trigger]:px-2.75 **:data-[slot=tabs-trigger]:font-semibold"
                        actions={
                            <AdminFilters
                                roles={roles}
                                values={params.filters}
                                onApply={params.setFilters}
                            />
                        }
                    >
                        {none ? (
                            <NoAdmins onAdd={() => setAdding(true)} />
                        ) : (
                            <DataTable
                                {...params.tableProps}
                                embedded
                                className="-mx-5.75 pb-4"
                                label="Admins"
                                columns={COLUMNS}
                                data={table.rows}
                                getRowId={admin => admin.id}
                                getRowHref={admin =>
                                    `/admins/${encodeURIComponent(admin.id)}`
                                }
                                totalPages={totalPages ?? 0}
                                pageSize={ADMINS_PAGE_SIZE}
                                alwaysShowPagination
                                status={table.status}
                                onRetry={table.onRetry}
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
                    roles={roles}
                    takenEmails={takenEmails}
                    onSave={onInvite}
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

/** Total, active and pending. A figure that is not known yet reads as loading. */
export function AdminFigures({
    cards,
    loading = false,
}: {
    cards: AdminCards | undefined;
    loading?: boolean;
}) {
    const figure = (label: string, value: number | undefined) => (
        <MetricCard
            label={label}
            value={value ?? null}
            loading={loading}
            {...CARD}
        />
    );
    return (
        <MetricGroup>
            {figure("Total users", cards?.total)}
            {figure("Active", cards?.active)}
            {figure("Pending invitations", cards?.pending)}
        </MetricGroup>
    );
}
