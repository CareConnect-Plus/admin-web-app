"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
    AccessDeniedState,
    QueryErrorState,
} from "@/components/patterns/states";
import { Skeleton } from "@/components/ui/skeleton";
import {
    adminsMutations,
    adminsQueries,
    askAgain,
} from "@/features/admins/api/adminsQueries";
import {
    AdminFigures,
    AdminsView,
} from "@/features/admins/components/AdminsView";
import { TenantAdminsScreen } from "@/features/admins/components/TenantAdmins";
import type { AdminFormInput } from "@/features/admins/hooks/useAdminFormController";
import { useAdminRoles } from "@/features/admins/hooks/useAdminRoles";
import { useAdminsParams } from "@/features/admins/hooks/useAdminsParams";
import { ADMIN_REFUSALS, ADMINS_PAGE_SIZE } from "@/features/admins/rules";
import type { InvitationSent } from "@/features/admins/types";
import { selectPortal } from "@/features/auth/reducer/authSlice";
import { listStatus } from "@/features/clinical/components/ClinicalList";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { refusedBy } from "@/features/finance/lib/act";
import { messagesOf } from "@/features/staff/lib/refusals";
import { isAccessDenied } from "@/lib/api/errors";
import { notify } from "@/lib/notify";
import { sendOnce } from "@/lib/saving";
import { useAppSelector } from "@/redux/hook";

const REFUSALS = messagesOf(ADMIN_REFUSALS);

/**
 * `/admins` is shared by both portals (spec 0004): Super Admins manage the
 * platform's admins here, and a tenant admin manages their organisation's.
 */
export function AdminsPageScreen() {
    const portal = useAppSelector(selectPortal);
    if (!portal) return null;
    return portal === "PLATFORM" ? (
        <PlatformAdminsScreen />
    ) : (
        <TenantAdminsScreen />
    );
}

/** The platform's admins. The API filters and pages; the URL holds both. */
function PlatformAdminsScreen() {
    const queryClient = useQueryClient();
    const params = useAdminsParams();
    const roles = useAdminRoles();
    const { from, to, roles: roleIds } = params.filters;
    const summary = useQuery(adminsQueries.summary());
    const list = useQuery(
        adminsQueries.list({
            ...(params.status ? { status: params.status } : {}),
            ...(from ? { addedFrom: from } : {}),
            ...(to ? { addedTo: to } : {}),
            ...(roleIds.length > 0 ? { roleIds } : {}),
            page: params.page - 1,
            size: ADMINS_PAGE_SIZE,
        }),
    );
    const inviting = useMutation(adminsMutations.invite(queryClient));

    const invite = async (input: AdminFormInput) => {
        let sent: InvitationSent | undefined;
        const result = await sendOnce(
            async () => {
                sent = await refusedBy(REFUSALS, () =>
                    inviting.mutateAsync(input),
                );
            },
            () => askAgain(queryClient),
        );
        if (result === "saved" && sent?.emailSent)
            notify.success(
                "Admin added successfully",
                "An invitation link has been sent to their email address.",
            );
        else if (result === "saved")
            notify.warning(
                "Admin added, but no invitation email went out",
                "Open their page and choose Resend Invitation.",
            );
        return result;
    };

    if (isAccessDenied(list.error))
        return (
            <div className="border-border bg-card rounded-xl border">
                <AccessDeniedState />
            </div>
        );

    return (
        <AdminsView
            portal="PLATFORM"
            params={params}
            notice={<RefreshNotice queries={[summary, list]} />}
            figures={
                summary.isLoadingError ? (
                    <section
                        aria-label="Admin figures"
                        className="border-border bg-card rounded-xl border"
                    >
                        <QueryErrorState
                            error={summary.error}
                            onRetry={() => void summary.refetch()}
                            title="Could not load the admin figures"
                            className="py-8"
                        />
                    </section>
                ) : (
                    <AdminFigures
                        cards={summary.data}
                        loading={summary.isPending}
                    />
                )
            }
            table={{
                rows: list.data?.items ?? [],
                totalPages: list.data?.totalPages,
                status: listStatus(list),
                onRetry: () => void list.refetch(),
            }}
            none={
                list.data?.totalItems === 0 &&
                !list.isPlaceholderData &&
                !params.hasActiveFilters
            }
            roles={roles}
            onInvite={invite}
        />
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
