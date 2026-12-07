import type { RoleCard, RoleDetail, RoleInput } from "@/features/roles/types";
import { adminPath } from "@/lib/api/adminPath";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The roles calls, on the signed in admin's portal prefix (spec 0006 AC-13,
 * AC-14). Feature work on Role Management adds the rest of the surface.
 */

export type RoleListParams = {
    status?: "ALL" | RoleCard["status"];
    search?: string;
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

    async create(input: RoleInput, signal?: AbortSignal): Promise<RoleDetail> {
        const { data } = await apiClient.post<RoleDetail>(
            adminPath("/roles"),
            input,
            { signal },
        );
        return data;
    },
};
