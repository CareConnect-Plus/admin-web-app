"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { PencilIcon, SearchXIcon, SettingsIcon } from "lucide-react";

import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    PageHeader,
    SectionCard,
    type BreadcrumbItem,
} from "@/components/patterns/page";
import { QueryErrorState, StatePanel } from "@/components/patterns/states";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { selectPortal } from "@/features/auth/reducer/authSlice";
import { Can } from "@/features/permissions/components/Can";
import { rolesQueries } from "@/features/roles/api/rolesQueries";
import { AdminsAssignedCard } from "@/features/roles/components/AdminsAssigned";
import { DeleteRoleAction } from "@/features/roles/components/DeleteRoleAction";
import {
    PermissionMatrix,
    PermissionMatrixSkeleton,
} from "@/features/roles/components/PermissionMatrix";
import { RoleStatusCard } from "@/features/roles/components/RoleStatusCard";
import { matrixValues } from "@/features/roles/matrix";
import {
    BUILT_IN_REASON,
    ROLE_STATUS_BADGE,
    ROLES_CONFIGURE,
} from "@/features/roles/status";
import type { RoleDetail } from "@/features/roles/types";
import { formatDate } from "@/lib/format";
import type { Portal } from "@/lib/api/types";
import { useAppSelector } from "@/redux/hook";

const BREADCRUMB: readonly BreadcrumbItem[] = [
    { label: "Settings", icon: SettingsIcon },
    { label: "Roles", href: "/roles" },
    { label: "Role details" },
];

/** The tinted note on a built in role, per portal (AC-11, Figma copy). */
const SYSTEM_NOTE: Record<Portal, { title: string; text: string }> = {
    PLATFORM: {
        title: "Platform access",
        text: "This role has full control over the platform, including tenant management, subscriptions, billing, access permissions, and system-wide configuration.",
    },
    TENANT: {
        title: "Full tenant access",
        text: "This role can access every tenant module and manage settings. Review assignments carefully before granting access.",
    },
};

const PERMISSIONS_HINT: Record<Portal, string> = {
    PLATFORM: "Review the access granted to this role across the platform.",
    TENANT: "Review the access granted to this role across your tenant.",
};

/**
 * Role details (spec 0007 AC-11 to AC-15, AC-18): who holds the role, its
 * status switch, Delete and Edit, and a read only matrix of what it grants.
 */
export function RoleDetailScreen({ roleId }: { roleId: string }) {
    const query = useQuery(rolesQueries.detail(roleId));

    if (query.isPending) return <RoleDetailSkeleton />;

    if (query.isError) {
        if (query.error.code === "ROLE_NOT_FOUND") return <RoleNotFound />;
        return (
            <div className="flex flex-col gap-8">
                <PageHeader title="Role details" breadcrumb={BREADCRUMB} />
                <div className="border-border bg-card rounded-xl border shadow-xs">
                    <QueryErrorState
                        error={query.error}
                        onRetry={() => void query.refetch()}
                        title="We could not load this role"
                    />
                </div>
            </div>
        );
    }

    return <RoleDetailView role={query.data} />;
}

function RoleDetailView({ role }: { role: RoleDetail }) {
    const portal = useAppSelector(selectPortal) ?? "PLATFORM";
    const status = ROLE_STATUS_BADGE[role.status];

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={role.name}
                titleAddon={
                    <Badge tone={status.tone} dot>
                        {status.label}
                    </Badge>
                }
                description={role.description}
                breadcrumb={BREADCRUMB}
                actions={<RoleActions role={role} />}
            />
            <div className="grid items-start gap-6 lg:grid-cols-[334px_minmax(0,1fr)]">
                <div className="flex flex-col gap-6">
                    <RoleInformationCard role={role} />
                    <AdminsAssignedCard role={role} />
                    <RoleStatusCard role={role} />
                    {role.isSystem && <SystemRoleNote portal={portal} />}
                </div>
                <RolePermissionsCard role={role} portal={portal} />
            </div>
        </div>
    );
}

/** Delete and Edit, for admins who may configure access (AC-15, AC-16). */
function RoleActions({ role }: { role: RoleDetail }) {
    return (
        <Can permission={ROLES_CONFIGURE}>
            <DeleteRoleAction role={role} />
            {role.editable ? (
                <Link
                    href={`/roles/edit/${role.id}`}
                    className={buttonVariants({ size: "lg" })}
                >
                    <PencilIcon data-icon="inline-start" aria-hidden="true" />
                    Edit
                </Link>
            ) : (
                <DisabledReason reason={BUILT_IN_REASON}>
                    <Button size="lg">
                        <PencilIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                        />
                        Edit
                    </Button>
                </DisabledReason>
            )}
        </Can>
    );
}

function RoleInformationCard({ role }: { role: RoleDetail }) {
    return (
        <SectionCard title="Role information">
            <dl className="flex flex-col gap-4">
                <InfoItem label="Role name">{role.name}</InfoItem>
                <InfoItem label="Last Modified">
                    <time dateTime={role.lastModifiedAt}>
                        {formatDate(role.lastModifiedAt)}
                    </time>
                </InfoItem>
                {role.lastModifiedBy && (
                    <InfoItem label="Modified By">
                        <span className="flex items-center gap-3">
                            <Avatar
                                name={role.lastModifiedBy.name}
                                size="sm"
                                decorative
                            />
                            <span className="text-sm font-medium">
                                {role.lastModifiedBy.name}
                            </span>
                        </span>
                    </InfoItem>
                )}
            </dl>
        </SectionCard>
    );
}

function InfoItem({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-muted-foreground text-sm">{label}</dt>
            <dd className="text-foreground text-base break-words">
                {children}
            </dd>
        </div>
    );
}

function SystemRoleNote({ portal }: { portal: Portal }) {
    const note = SYSTEM_NOTE[portal];
    return (
        <aside className="bg-brand-tint flex flex-col gap-3 rounded-xl p-6">
            <h2 className="text-foreground text-base font-semibold">
                {note.title}
            </h2>
            <p className="text-foreground text-sm">{note.text}</p>
        </aside>
    );
}

function RolePermissionsCard({
    role,
    portal,
}: {
    role: RoleDetail;
    portal: Portal;
}) {
    const modules = useQuery(rolesQueries.modules());
    const titleId = React.useId();

    // Not a SectionCard: the table runs edge to edge under a padded title.
    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex flex-col gap-6 overflow-hidden rounded-xl border shadow-sm"
        >
            <div className="flex flex-col gap-1 px-6 pt-6">
                <h2
                    id={titleId}
                    className="text-foreground text-lg font-semibold"
                >
                    Role permissions
                </h2>
                <p className="text-muted-foreground text-sm">
                    {PERMISSIONS_HINT[portal]}
                </p>
            </div>
            <div>
                {modules.isPending ? (
                    <PermissionMatrixSkeleton />
                ) : modules.isError ? (
                    <QueryErrorState
                        error={modules.error}
                        onRetry={() => void modules.refetch()}
                        title="We could not load the permissions"
                    />
                ) : (
                    <PermissionMatrix
                        modules={modules.data}
                        values={matrixValues(modules.data, role.permissions)}
                        label={`Permissions granted by ${role.name}`}
                    />
                )}
            </div>
        </section>
    );
}

/** AC-18: the role was deleted, or the id never existed. */
export function RoleNotFound() {
    return (
        <div className="border-border bg-card rounded-xl border shadow-xs">
            <StatePanel
                icon={SearchXIcon}
                title="This role no longer exists"
                text="It may have been deleted by another admin."
                action={
                    <Link
                        href="/roles"
                        className={buttonVariants({
                            variant: "secondary",
                            size: "sm",
                        })}
                    >
                        Back to Roles
                    </Link>
                }
            />
        </div>
    );
}

function RoleDetailSkeleton() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span className="sr-only" role="status">
                Loading role
            </span>
            <div className="flex flex-col gap-4">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-8 w-64" />
                <Skeleton className="h-4 w-96 max-w-full" />
            </div>
            <div className="grid items-start gap-6 lg:grid-cols-[334px_minmax(0,1fr)]">
                <div className="flex flex-col gap-6">
                    <Skeleton className="h-64 rounded-xl" />
                    <Skeleton className="h-28 rounded-xl" />
                </div>
                <Skeleton className="h-96 rounded-xl" />
            </div>
        </div>
    );
}
