import type { PlatformAdmin } from "@/features/admins/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

const DIRECTORY = "/api/v1/admin/sys/admins/directory";
const PAGE_SIZE = 100;

/*
 * Platform admins. Only the active ones are read so far, to assign escalated
 * tickets to (spec 0027). The Admin Management pages are still on stubs.
 */
export const adminsApi = {
    /** Every active platform admin. The endpoint pages, so this reads on. */
    async active(signal?: AbortSignal): Promise<PlatformAdmin[]> {
        const admins: PlatformAdmin[] = [];
        for (let page = 0, pages = 1; page < pages; page += 1) {
            const { data } = await apiClient.get<Page<PlatformAdmin>>(
                DIRECTORY,
                { params: { status: "ACTIVE", page, size: PAGE_SIZE }, signal },
            );
            admins.push(...data.items);
            pages = data.totalPages;
        }
        return admins;
    },
};
