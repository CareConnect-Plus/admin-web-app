"use client";

import { useQuery } from "@tanstack/react-query";

import { adminsQueries } from "@/features/admins/api/adminsQueries";
import { AdminDetailView } from "@/features/admins/components/AdminDetailView";
import { TenantAdminScreen } from "@/features/admins/components/TenantAdmins";
import { useAdminRoles } from "@/features/admins/hooks/useAdminRoles";
import { usePlatformAdminActions } from "@/features/admins/hooks/usePlatformAdminActions";
import type { PlatformAdminDetail } from "@/features/admins/types";
import { selectPortal } from "@/features/auth/reducer/authSlice";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { useAppSelector } from "@/redux/hook";

/** One admin of the signed in admin's portal (spec 0028). */
export function AdminDetailScreen({ adminId }: { adminId: string }) {
    const portal = useAppSelector(selectPortal);
    if (!portal) return null;
    return portal === "PLATFORM" ? (
        <PlatformAdminScreen adminId={adminId} />
    ) : (
        <TenantAdminScreen adminId={adminId} />
    );
}

function PlatformAdminScreen({ adminId }: { adminId: string }) {
    const query = useQuery(adminsQueries.detail(adminId));
    return (
        <RecordPage query={query} label="this admin">
            {detail => <PlatformAdminPage id={adminId} detail={detail} />}
        </RecordPage>
    );
}

function PlatformAdminPage({
    id,
    detail,
}: {
    id: string;
    detail: PlatformAdminDetail;
}) {
    const roles = useAdminRoles();
    const { actions, clash } = usePlatformAdminActions(id);
    return (
        <AdminDetailView
            portal="PLATFORM"
            detail={detail}
            roles={roles}
            actions={actions}
            clash={clash}
        />
    );
}
