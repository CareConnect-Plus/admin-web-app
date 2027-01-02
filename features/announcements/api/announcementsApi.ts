import type {
    Announcement,
    AnnouncementCounts,
    AnnouncementInput,
    AnnouncementStatus,
    Delivery,
} from "@/features/announcements/types";
import { apiClient } from "@/lib/api/client";
import type { IsoDate, Page } from "@/lib/api/types";
import { toIsoDate } from "@/lib/format";

/*
 * The platform announcement calls (spec 0026), on the platform portal only.
 * Reading needs `SYSTEM_CONFIGURATION.read`, and every change needs
 * `SYSTEM_CONFIGURATION.write`.
 */
const ANNOUNCEMENTS = "/api/v1/admin/sys/announcements";
const urlOf = (id: string, ...rest: string[]) =>
    [ANNOUNCEMENTS, encodeURIComponent(id), ...rest].join("/");

/** The page size for reading every announcement. */
const READ_ALL_SIZE = 100;

type ServerParams = {
    /** Leave out for every status. */
    status?: AnnouncementStatus;
    search?: string;
};

export type AnnouncementListParams = ServerParams & {
    delivery?: Delivery;
    /** The days it was written on, both included. */
    written?: { from: IsoDate; to: IsoDate };
    /** 0 based, as the API counts. */
    page: number;
    size: number;
};

async function readPage(
    {
        status = "ALL",
        ...params
    }: Omit<ServerParams, "status"> & {
        status?: AnnouncementStatus | "ALL";
        page: number;
        size: number;
    },
    signal?: AbortSignal,
) {
    const { data } = await apiClient.get<Page<Announcement>>(ANNOUNCEMENTS, {
        params: { status, ...params },
        signal,
    });
    return data;
}

async function readAll(params: ServerParams, signal?: AbortSignal) {
    const found: Announcement[] = [];
    for (let page = 0, pages = 1; page < pages; page += 1) {
        const data = await readPage(
            { ...params, page, size: READ_ALL_SIZE },
            signal,
        );
        found.push(...data.items);
        pages = data.totalPages;
    }
    return found;
}

export const announcementsApi = {
    /**
     * One page. The endpoint cannot filter by delivery or by day, so with
     * either one every announcement is read and filtered here.
     */
    async list(
        { delivery, written, page, size, ...params }: AnnouncementListParams,
        signal?: AbortSignal,
    ): Promise<Page<Announcement>> {
        if (!delivery && !written)
            return readPage({ ...params, page, size }, signal);
        const found = (await readAll(params, signal)).filter(a => {
            const day = toIsoDate(a.createdAt);
            return (
                (!delivery || a.delivery === delivery) &&
                (!written || (day >= written.from && day <= written.to))
            );
        });
        return {
            items: found.slice(page * size, (page + 1) * size),
            page,
            size,
            totalItems: found.length,
            totalPages: Math.ceil(found.length / size),
        };
    },

    /** The newest 100, whatever their status. ASSUMED: newest come first. */
    async newest(): Promise<Announcement[]> {
        return (await readPage({ page: 0, size: READ_ALL_SIZE })).items;
    },

    /** The figures above the table. */
    async summary(signal?: AbortSignal): Promise<AnnouncementCounts> {
        const { data } = await apiClient.get<AnnouncementCounts>(
            `${ANNOUNCEMENTS}/summary`,
            { signal },
        );
        return data;
    },

    async detail(id: string, signal?: AbortSignal): Promise<Announcement> {
        const { data } = await apiClient.get<Announcement>(urlOf(id), {
            signal,
        });
        return data;
    },

    /** Saves a draft, sends at once or schedules, as `action` says. */
    async create(input: AnnouncementInput): Promise<Announcement> {
        const { data } = await apiClient.post<Announcement>(
            ANNOUNCEMENTS,
            input,
        );
        return data;
    },

    /** 409 `NOT_EDITABLE` once sent or cancelled. */
    async update(id: string, input: AnnouncementInput): Promise<Announcement> {
        const { data } = await apiClient.put<Announcement>(urlOf(id), input);
        return data;
    },

    /** Sends it now, as it was last saved. */
    async send(id: string): Promise<Announcement> {
        const { data } = await apiClient.post<Announcement>(urlOf(id, "send"));
        return data;
    },

    async cancel(id: string): Promise<Announcement> {
        const { data } = await apiClient.post<Announcement>(
            urlOf(id, "cancel"),
        );
        return data;
    },
};
