import type {
    AssignedUser,
    PermissionModule,
    RoleCard,
    RoleDetail,
    RoleInput,
    RoleStatus,
    RoleSummary,
} from "@/features/roles/types";
import { adminPath } from "@/lib/api/adminPath";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The roles calls, on the signed in admin's portal prefix (spec 0006 AC-13,
 * AC-14; spec 0007 API surface).
 */

export type RoleStatusFilter = "ALL" | RoleCard["status"];

export type RoleListParams = {
    status?: RoleStatusFilter;
    search?: string;
    /** 0 based, as the API counts. */
    page?: number;
    size?: number;
};

export const rolesApi = {
    async list(
        params: RoleListParams = {},
        signal?: AbortSignal,
    ): Promise<Page<RoleCard>> {
        const { data } = await apiClient.get<Page<RoleCard>>(
            adminPath("/roles"),
            { params, signal },
        );
        return data;
    },

    async summary(signal?: AbortSignal): Promise<RoleSummary> {
        const { data } = await apiClient.get<RoleSummary>(
            adminPath("/roles/summary"),
            { signal },
        );
        return data;
    },

    /** The modules a role can grant, in the server's order (AC-5, AC-11). */
    async modules(signal?: AbortSignal): Promise<PermissionModule[]> {
        const { data } = await apiClient.get<PermissionModule[]>(
            adminPath("/roles/modules"),
            { signal },
        );
        return data;
    },

    async detail(roleId: string, signal?: AbortSignal): Promise<RoleDetail> {
        const { data } = await apiClient.get<RoleDetail>(
            adminPath(`/roles/${encodeURIComponent(roleId)}`),
            { signal },
        );
        return data;
    },

    /** Every admin holding the role. Not paginated (AC-12). */
    async users(roleId: string, signal?: AbortSignal): Promise<AssignedUser[]> {
        const { data } = await apiClient.get<AssignedUser[]>(
            adminPath(`/roles/${encodeURIComponent(roleId)}/users`),
            { signal },
        );
        return data;
    },

    /** Replaces the role's text, status and whole matrix (AC-9). */
    async update(
        roleId: string,
        input: RoleInput,
        signal?: AbortSignal,
    ): Promise<RoleDetail> {
        const { data } = await apiClient.put<RoleDetail>(
            adminPath(`/roles/${encodeURIComponent(roleId)}`),
            input,
            { signal },
        );
        return data;
    },

    /** Turns a role on or off straight away (AC-13). */
    async updateStatus(
        roleId: string,
        status: RoleStatus,
        signal?: AbortSignal,
    ): Promise<RoleDetail> {
        const { data } = await apiClient.patch<RoleDetail>(
            adminPath(`/roles/${encodeURIComponent(roleId)}/status`),
            { status },
            { signal },
        );
        return data;
    },

    /** Ends the role. 409 `ROLE_IN_USE` while anyone holds it (AC-14). */
    async remove(roleId: string, signal?: AbortSignal): Promise<void> {
        await apiClient.delete(
            adminPath(`/roles/${encodeURIComponent(roleId)}`),
            { signal },
        );
    },

    async create(input: RoleInput, signal?: AbortSignal): Promise<RoleDetail> {
        const { data } = await apiClient.post<RoleDetail>(
            adminPath("/roles"),
            input,
            { signal },
        );
        return data;
    },
};
