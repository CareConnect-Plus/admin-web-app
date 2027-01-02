import type { AdminUser, Me } from "@/features/auth/types";
import { builtInTenantGrants } from "@/features/permissions/builtInRole";
import { flattenModuleAccess } from "@/features/permissions/flatten";

/**
 * The only way to build the signed in admin: from `/auth/me` (spec 0005).
 * The role comes from `assignedRole`, permissions from the module matrix plus
 * the grants an active built in tenant role carries (spec 0009 AC-1). The
 * legacy `role` string is not stored.
 */
export function toAdminUser(me: Me): AdminUser {
    return {
        id: me.id,
        email: me.email,
        fullName: me.fullName,
        avatarUrl: me.avatarUrl ?? null,
        portal: me.portal,
        tenantSlug: me.tenantSlug,
        organisationName: me.organisationName,
        sessionId: me.sessionId,
        role: me.assignedRole,
        permissions: [
            ...new Set([
                ...flattenModuleAccess(me.permissions),
                ...builtInTenantGrants(me),
            ]),
        ],
        canManageAccess: me.canManageAccess,
    };
}
