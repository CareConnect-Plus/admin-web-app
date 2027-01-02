import type {
    AdminCards,
    AdminEditInput,
    AdminStatusInput,
    InvitationSent,
    InviteCreated,
    PlatformAdmin,
    PlatformAdminDetail,
    PlatformAdminStatus,
    PlatformInviteInput,
} from "@/features/admins/types";
import { apiClient } from "@/lib/api/client";
import type { IsoDate, Page } from "@/lib/api/types";

/*
 * The platform's own admins (spec 0028), for the platform portal only. The
 * tenant portal's pages are still on stubs: its contract has no admin detail,
 * summary or status endpoint.
 */
const path = (...parts: string[]) =>
    ["/api/v1/admin/sys/admins", ...parts.map(encodeURIComponent)].join("/");

const PAGE_SIZE = 100;

export type AdminListParams = {
    /** Every status when left out, as with "ALL". */
    status?: PlatformAdminStatus | "ALL";
    roleIds?: readonly string[];
    /** The days they were added, both included. */
    addedFrom?: IsoDate;
    addedTo?: IsoDate;
    /** 0 based, as the API counts. */
    page: number;
    size: number;
};

/** Drops `devInviteLink` here, so nothing can show, log or cache it. */
const toSent = ({ emailSent }: InviteCreated): InvitationSent => ({
    emailSent,
});

export const adminsApi = {
    async list(
        { roleIds, ...params }: AdminListParams,
        signal?: AbortSignal,
    ): Promise<Page<PlatformAdmin>> {
        const { data } = await apiClient.get<Page<PlatformAdmin>>(
            path("directory"),
            {
                // One comma separated value, as the API accepts.
                params: {
                    ...params,
                    ...(roleIds?.length ? { roleIds: roleIds.join() } : {}),
                },
                signal,
            },
        );
        return data;
    },

    /**
     * Every platform admin with this status. The endpoint pages, so this reads
     * on.
     */
    async everyone(
        status: PlatformAdminStatus | "ALL",
        signal?: AbortSignal,
    ): Promise<PlatformAdmin[]> {
        const admins: PlatformAdmin[] = [];
        for (let page = 0, pages = 1; page < pages; page += 1) {
            const data = await adminsApi.list(
                { status, page, size: PAGE_SIZE },
                signal,
            );
            admins.push(...data.items);
            pages = data.totalPages;
        }
        return admins;
    },

    async summary(signal?: AbortSignal): Promise<AdminCards> {
        const { data } = await apiClient.get<AdminCards>(path("summary"), {
            signal,
        });
        return data;
    },

    async detail(
        id: string,
        signal?: AbortSignal,
    ): Promise<PlatformAdminDetail> {
        const { data } = await apiClient.get<PlatformAdminDetail>(path(id), {
            signal,
        });
        return data;
    },

    /** 409 `EMAIL_IN_USE` or `ROLE_INACTIVE`. */
    async invite(input: PlatformInviteInput): Promise<InvitationSent> {
        const { data } = await apiClient.post<InviteCreated>(
            path("invites"),
            input,
        );
        return toSent(data);
    },

    /** Name and role. The email cannot change. */
    async update(
        id: string,
        input: AdminEditInput,
    ): Promise<PlatformAdminDetail> {
        const { data } = await apiClient.put<PlatformAdminDetail>(
            path(id),
            input,
        );
        return data;
    },

    /** A later `effectiveDate` schedules the change instead. */
    async setStatus(
        id: string,
        input: AdminStatusInput,
    ): Promise<PlatformAdminDetail> {
        const { data } = await apiClient.post<PlatformAdminDetail>(
            path(id, "status"),
            input,
        );
        return data;
    },

    /** 404 `NOTHING_SCHEDULED`. */
    async cancelScheduled(id: string): Promise<PlatformAdminDetail> {
        const { data } = await apiClient.delete<PlatformAdminDetail>(
            path(id, "scheduled-status"),
        );
        return data;
    },

    /** The earlier link stops working. */
    async resendInvitation(id: string): Promise<InvitationSent> {
        const { data } = await apiClient.post<InviteCreated>(
            path(id, "invitation", "resend"),
        );
        return toSent(data);
    },

    /** The admin leaves the list, so the email can be invited again. */
    async cancelInvitation(id: string): Promise<void> {
        await apiClient.delete(path(id, "invitation"));
    },
};
