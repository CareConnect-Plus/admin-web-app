import type {
    NotificationTemplate,
    TemplateInput,
    TemplatePreview,
} from "@/features/notification-templates/types";
import { apiClient } from "@/lib/api/client";

/*
 * The notification template calls (spec 0026), on the platform portal only.
 * Reading needs `SYSTEM_CONFIGURATION.read`, and every change needs
 * `SYSTEM_CONFIGURATION.write`.
 */
const TEMPLATES = "/api/v1/admin/sys/notification-templates";
const urlOf = (id: string) => `${TEMPLATES}/${encodeURIComponent(id)}`;

export const templatesApi = {
    /** Every template of every type. Not paged, so the page does the tabs. */
    async list(signal?: AbortSignal): Promise<NotificationTemplate[]> {
        const { data } = await apiClient.get<NotificationTemplate[]>(
            TEMPLATES,
            { params: { type: "ALL" }, signal },
        );
        return data;
    },

    async detail(
        id: string,
        signal?: AbortSignal,
    ): Promise<NotificationTemplate> {
        const { data } = await apiClient.get<NotificationTemplate>(urlOf(id), {
            signal,
        });
        return data;
    },

    /** A saved template with the server's example values filled in. */
    async preview(id: string, signal?: AbortSignal): Promise<TemplatePreview> {
        const { data } = await apiClient.get<TemplatePreview>(
            `${urlOf(id)}/preview`,
            { signal },
        );
        return data;
    },

    /** 400 `UNKNOWN_MERGE_FIELD`. */
    async create(input: TemplateInput): Promise<NotificationTemplate> {
        const { data } = await apiClient.post<NotificationTemplate>(
            TEMPLATES,
            input,
        );
        return data;
    },

    /** 400 `UNKNOWN_MERGE_FIELD`. */
    async update(
        id: string,
        input: TemplateInput,
    ): Promise<NotificationTemplate> {
        const { data } = await apiClient.put<NotificationTemplate>(
            urlOf(id),
            input,
        );
        return data;
    },
};
