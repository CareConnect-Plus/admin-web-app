"use client";

import * as React from "react";
import { notFound, useRouter } from "next/navigation";

import { adminName } from "@/features/admins/adminStatus";
import {
    AdminDetailView,
    type AdminActions,
} from "@/features/admins/components/AdminDetailView";
import {
    AdminFigures,
    AdminsView,
} from "@/features/admins/components/AdminsView";
import { useAdminsParams } from "@/features/admins/hooks/useAdminsParams";
import { ADMINS_PAGE_SIZE, statusMessage } from "@/features/admins/rules";
import {
    cancelInviteStub,
    changeAdminRoleStub,
    changeAdminStatusStub,
    inviteAdminStub,
    resendInviteStub,
    TENANT_ROLES_STUB,
    useAdminsStub,
} from "@/features/admins/stubs/admins";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { useAppSelector } from "@/redux/hook";

/*
 * STUB: the tenant portal's Admin Management (spec 0028), on sample data. The
 * tenant contract has no admin detail, summary or status endpoint yet. Once it
 * does, these join the platform screens on `adminsApi`, and this file goes.
 */

const ROLES = { all: TENANT_ROLES_STUB, active: TENANT_ROLES_STUB }; // STUB:

export function TenantAdminsScreen() {
    const admins = useAdminsStub().map(({ admin }) => admin); // STUB: becomes the list query
    const user = useAppSelector(selectUser);
    const params = useAdminsParams();
    const { from, to } = params.filters;
    // A role id from the other portal, or an old link, filters nothing.
    const roles = params.filters.roles.filter(id =>
        ROLES.all.some(role => role.id === id),
    );
    // STUB: becomes the query's own filters.
    const visible = admins.filter(admin => {
        const day = toIsoDate(admin.createdAt);
        return (
            (!params.status || admin.status === params.status) &&
            (!from || day >= from) &&
            (!to || day <= to) &&
            (roles.length === 0 || roles.some(id => id === admin.roleId))
        );
    });
    const count = (status: string) =>
        admins.filter(admin => admin.status === status).length; // STUB:
    const start = (params.page - 1) * ADMINS_PAGE_SIZE;

    return (
        <AdminsView
            portal="TENANT"
            params={params}
            figures={
                <AdminFigures
                    cards={{
                        total: admins.length,
                        active: count("ACTIVE"),
                        pending: count("INVITED"),
                    }}
                />
            }
            table={{
                rows: visible.slice(start, start + ADMINS_PAGE_SIZE),
                totalPages: Math.ceil(visible.length / ADMINS_PAGE_SIZE),
                status: "success", // STUB:
                onRetry: () => {}, // STUB:
            }}
            none={admins.length === 0}
            roles={ROLES}
            takenEmails={admins.flatMap(({ email }) =>
                email ? [email.toLowerCase()] : [],
            )}
            onInvite={async input => {
                await inviteAdminStub(input, user?.fullName); // STUB: becomes the invite mutation
                notify.success(
                    "Admin added successfully",
                    "An invitation link has been sent to their email address.",
                );
                return "saved";
            }}
        />
    );
}

export function TenantAdminScreen({ adminId }: { adminId: string }) {
    const router = useRouter();
    // Cancelling an invitation removes this admin while the list opens.
    const [leaving, setLeaving] = React.useState(false);
    const detail = useAdminsStub().find(({ admin }) => admin.id === adminId); // STUB: becomes the detail query
    // Each portal has its own list, so the other portal's admin is not found.
    if (!detail) {
        if (leaving) return null;
        notFound();
    }

    const actions: AdminActions = {
        edit: async (_seen, { roleId }) => {
            await changeAdminRoleStub(adminId, roleId); // STUB: becomes the change role mutation
            notify.success(
                "Admin updated successfully",
                "The admin’s role and access have been changed.",
            );
            return "saved";
        },
        changeStatus: async (seen, { status }) => {
            await changeAdminStatusStub(adminId, status); // STUB: becomes the status mutation
            notify.success(
                ...statusMessage(
                    { ...seen, admin: { ...seen.admin, status } },
                    status,
                ),
            );
            return "saved";
        },
        cancelScheduled: async () => {}, // STUB: nothing is ever scheduled here
        resend: async () => {
            await resendInviteStub(); // STUB: becomes the resend invitation mutation
            notify.success(
                "Invitation resent",
                "A new invitation link has been sent to their email address.",
            );
        },
        cancelInvite: async seen => {
            setLeaving(true);
            await cancelInviteStub(adminId); // STUB: becomes the cancel invitation mutation
            notify.success(
                "Invitation cancelled",
                `${adminName(seen.admin)} can no longer use the invitation link.`,
            );
            router.push("/admins");
        },
    };
    return (
        <AdminDetailView
            portal="TENANT"
            detail={detail}
            roles={ROLES}
            actions={actions}
        />
    );
}
