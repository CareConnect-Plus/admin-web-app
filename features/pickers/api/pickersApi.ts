import type { PickerKind, PickerOption } from "@/features/pickers/types";
import { apiClient } from "@/lib/api/client";

/** Names for dropdowns: at most 200, active ones only. Any admin may ask. */
export const pickersApi = {
    async options(
        kind: PickerKind,
        signal?: AbortSignal,
    ): Promise<PickerOption[]> {
        const { data } = await apiClient.get<PickerOption[]>(
            `/api/v1/admin/tenant/options/${kind}`,
            { signal },
        );
        return data;
    },
};
