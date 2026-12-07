import "@tanstack/react-query";

import type { ApiClientError } from "@/lib/api/errors";

/*
 * Registers the app's error and mutation meta types with React Query (spec
 * 0006 AC-3), so `error.code` and `meta.toast` type check without casts.
 */
declare module "@tanstack/react-query" {
    interface Register {
        defaultError: ApiClientError;
        mutationMeta: { toast?: false };
    }
}
