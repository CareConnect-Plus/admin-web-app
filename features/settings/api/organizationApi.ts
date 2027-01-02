import type { Organization } from "@/features/settings/types";
import { apiClient } from "@/lib/api/client";

/*
 * The organisation calls (spec 0032). Tenant portal only, and read only: the
 * backend has nothing that changes an organisation from its own side.
 */
const ORGANIZATION = "/api/v1/admin/tenant/organization";

export const organizationApi = {
    async get(signal?: AbortSignal): Promise<Organization> {
        const { data } = await apiClient.get<Organization>(ORGANIZATION, {
            signal,
        });
        return data;
    },
};
