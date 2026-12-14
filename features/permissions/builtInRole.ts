import type { Me } from "@/features/auth/types";
import type { Permission } from "@/features/permissions/types";

/**
 * The grants an active built in tenant role carries (spec 0009 AC-1). The
 * backend gives a tenant's Settings pages to the built in Tenant Admin role,
 * not to a module row, so `toAdminUser` adds these names for that caller.
 * Every other caller gets nothing: a platform admin, a custom tenant role, or
 * an inactive built in role. Missing or unexpected values deny.
 */
export function builtInTenantGrants(me: Me): Permission[] {
    if (
        me.portal !== "TENANT" ||
        me.assignedRole?.isSystem !== true ||
        me.assignedRole?.status !== "ACTIVE"
    ) {
        return [];
    }
    return [
        "ACCESS_MANAGEMENT.read",
        "ACCESS_MANAGEMENT.write",
        "ACCESS_MANAGEMENT.configure",
        "SYSTEM_CONFIGURATION.read",
        "SYSTEM_CONFIGURATION.write",
        "SYSTEM_CONFIGURATION.configure",
    ];
}
