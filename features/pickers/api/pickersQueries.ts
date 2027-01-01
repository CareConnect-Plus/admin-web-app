import { queryOptions } from "@tanstack/react-query";

import { pickersApi } from "@/features/pickers/api/pickersApi";
import type { PickerKind } from "@/features/pickers/types";

export const pickersKeys = {
    all: ["pickers"] as const,
    options: (kind: PickerKind) => [...pickersKeys.all, kind] as const,
};

export const pickersQueries = {
    options: (kind: PickerKind) =>
        queryOptions({
            queryKey: pickersKeys.options(kind),
            queryFn: ({ signal }) => pickersApi.options(kind, signal),
        }),
};
