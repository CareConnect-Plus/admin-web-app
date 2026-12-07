"use client";

import {
    MutationCache,
    QueryClient,
    QueryClientProvider,
} from "@tanstack/react-query";
import { useState } from "react";

import { isRetryable } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

/**
 * The app's query client (spec 0006 AC-11, AC-12). Queries stay fresh for a
 * minute, refetch on window focus, and retry once only on the network, a
 * timeout or a 5xx. Mutations never retry, and every failed one toasts its
 * message unless it opts out with `meta: { toast: false }` or the session
 * ended (that has its own toast).
 */
export function createQueryClient(): QueryClient {
    return new QueryClient({
        mutationCache: new MutationCache({
            onError: (error, _variables, _onMutateResult, mutation) => {
                if (mutation.meta?.toast === false) return;
                if (error.code === "SESSION_ENDED") return;
                notify.error(error.message);
            },
        }),
        defaultOptions: {
            queries: {
                staleTime: 60 * 1000,
                refetchOnWindowFocus: true,
                retry: (failureCount, error) =>
                    failureCount < 1 && isRetryable(error),
            },
            mutations: {
                retry: false,
            },
        },
    });
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
    const [queryClient] = useState(createQueryClient);

    return (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );
}
