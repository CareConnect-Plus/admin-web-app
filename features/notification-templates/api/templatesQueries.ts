import {
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import { templatesApi } from "@/features/notification-templates/api/templatesApi";
import type { TemplateInput } from "@/features/notification-templates/types";

/** Query keys for templates, rooted at `["notification-templates"]`. */
export const templatesKeys = {
    all: ["notification-templates"] as const,
    list: () => [...templatesKeys.all, "list"] as const,
    detail: (id: string) => [...templatesKeys.all, "detail", id] as const,
    preview: (id: string) => [...templatesKeys.all, "preview", id] as const,
};

export const templatesQueries = {
    list: () =>
        queryOptions({
            queryKey: templatesKeys.list(),
            queryFn: ({ signal }) => templatesApi.list(signal),
        }),
    detail: (id: string) =>
        queryOptions({
            queryKey: templatesKeys.detail(id),
            queryFn: ({ signal }) => templatesApi.detail(id, signal),
        }),
    /** Never kept: it must show the wording as it is saved now. */
    preview: (id: string) =>
        queryOptions({
            queryKey: templatesKeys.preview(id),
            queryFn: ({ signal }) => templatesApi.preview(id, signal),
            staleTime: 0,
            gcTime: 0,
        }),
};

/** Reads the templates again. */
export const refreshTemplates = (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: templatesKeys.all });

/* None toasts by itself: they are sent through `lib/saving.ts`. */
export const templatesMutations = {
    /** Creates a template, or changes the one with this `id`. */
    save: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: ({
                id,
                input,
            }: {
                id: string | null;
                input: TemplateInput;
            }) =>
                id === null
                    ? templatesApi.create(input)
                    : templatesApi.update(id, input),
            meta: { toast: false },
            onSuccess: () => refreshTemplates(queryClient),
        }),
};
