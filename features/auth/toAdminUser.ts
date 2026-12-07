import type { AdminUser, Me } from "@/features/auth/types";
import { flattenModuleAccess } from "@/features/permissions/flatten";

/**
 * The only way to build the signed in admin: from `/auth/me` (spec 0005).
 * The role comes from `assignedRole`, permissions from the module matrix. The
 * legacy `role` string is not stored.
 */
export function toAdminUser(me: Me): AdminUser {
    return {
        id: me.id,
        email: me.email,
        fullName: me.fullName,
        portal: me.portal,
        tenantSlug: me.tenantSlug,
        organisationName: me.organisationName,
        sessionId: me.sessionId,
        role: me.assignedRole,
        permissions: flattenModuleAccess(me.permissions),
        canManageAccess: me.canManageAccess,
    };
}
