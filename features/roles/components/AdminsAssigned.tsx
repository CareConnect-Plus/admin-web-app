"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { AvatarStack } from "@/components/patterns/avatar-stack";
import { SectionCard } from "@/components/patterns/page";
import { QueryErrorState } from "@/components/patterns/states";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { rolesQueries } from "@/features/roles/api/rolesQueries";
import type { RoleDetail } from "@/features/roles/types";
import { formatDate, humanizeEnum } from "@/lib/format";

/**
 * The "Admins Assigned" card (spec 0007 AC-12). With holders, the avatar row
 * is a button that opens the full list; with none, it says so.
 */
export function AdminsAssignedCard({ role }: { role: RoleDetail }) {
    const [open, setOpen] = React.useState(false);
    const { count, preview } = role.adminsAssigned;

    return (
        <SectionCard title="Admins Assigned">
            {count > 0 ? (
                <>
                    <button
                        type="button"
                        onClick={() => setOpen(true)}
                        aria-label={`View all ${count} ${count === 1 ? "admin" : "admins"}`}
                        className="focus-ring hover:bg-muted -m-1 self-start rounded-full p-1 transition-colors"
                    >
                        <AvatarStack people={preview} total={count} />
                    </button>
                    <AdminsDialog
                        role={role}
                        open={open}
                        onOpenChange={setOpen}
                    />
                </>
            ) : (
                <p className="text-muted-foreground text-sm">
                    No admins assigned
                </p>
            )}
        </SectionCard>
    );
}

function AdminsDialog({
    role,
    open,
    onOpenChange,
}: {
    role: RoleDetail;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[480px]">
                <DialogHeader>
                    <DialogTitle>Admins assigned to {role.name}</DialogTitle>
                </DialogHeader>
                {open && <AdminsList roleId={role.id} />}
            </DialogContent>
        </Dialog>
    );
}

function AdminsList({ roleId }: { roleId: string }) {
    const query = useQuery(rolesQueries.users(roleId));

    if (query.isPending) {
        return (
            <div aria-busy="true" className="flex flex-col gap-4">
                <span className="sr-only" role="status">
                    Loading admins
                </span>
                {[0, 1, 2].map(i => (
                    <div key={i} className="flex items-center gap-3">
                        <Skeleton className="size-10 rounded-full" />
                        <div className="flex flex-1 flex-col gap-1.5">
                            <Skeleton className="h-4 w-36" />
                            <Skeleton className="h-3 w-48" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    if (query.isError) {
        return (
            <QueryErrorState
                error={query.error}
                onRetry={() => void query.refetch()}
                title="We could not load the admins"
                className="py-6"
            />
        );
    }

    return (
        <ul aria-label="Admins" className="-mx-6 flex flex-col">
            {query.data.map(admin => (
                <li
                    key={admin.userId}
                    className="border-border flex items-center gap-3 border-t px-6 py-3 first:border-t-0"
                >
                    <Avatar
                        name={admin.fullName}
                        src={admin.avatarUrl}
                        size="md"
                        decorative
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                        <p className="text-foreground truncate text-sm font-medium">
                            {admin.fullName}
                        </p>
                        <p className="text-muted-foreground truncate text-xs">
                            {admin.email}
                        </p>
                        <p className="text-muted-foreground text-xs">
                            Assigned{" "}
                            <time dateTime={admin.assignedAt}>
                                {formatDate(admin.assignedAt)}
                            </time>
                        </p>
                    </div>
                    <Badge
                        tone={
                            admin.accountStatus === "ACTIVE"
                                ? "success"
                                : "neutral"
                        }
                        dot
                    >
                        {humanizeEnum(admin.accountStatus)}
                    </Badge>
                </li>
            ))}
        </ul>
    );
}
