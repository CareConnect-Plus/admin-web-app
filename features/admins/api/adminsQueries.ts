import { queryOptions } from "@tanstack/react-query";

import { adminsApi } from "@/features/admins/api/adminsApi";

/** Query keys for platform admins, rooted at `["admins"]`. */
export const adminsKeys = {
    all: ["admins"] as const,
    active: () => [...adminsKeys.all, "active"] as const,
};

export const adminsQueries = {
    active: () =>
        queryOptions({
            queryKey: adminsKeys.active(),
            queryFn: ({ signal }) => adminsApi.active(signal),
        }),
};
