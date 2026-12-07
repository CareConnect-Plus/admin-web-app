import * as React from "react";
import type { Store } from "@reduxjs/toolkit";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { Provider } from "react-redux";

import { createQueryClient } from "@/providers/QueryProvider";

/** A fresh app query client for one test, with no query retries. */
export function createTestQueryClient(): QueryClient {
    const client = createQueryClient();
    client.setDefaultOptions({
        ...client.getDefaultOptions(),
        queries: { ...client.getDefaultOptions().queries, retry: false },
    });
    return client;
}

type TestProvidersProps = {
    store: Store;
    queryClient?: QueryClient;
    children: React.ReactNode;
};

/** The Redux store and a React Query client, as the app's root layout gives them. */
export function TestProviders({
    store,
    queryClient,
    children,
}: TestProvidersProps) {
    const [client] = React.useState(
        () => queryClient ?? createTestQueryClient(),
    );
    return (
        <QueryClientProvider client={client}>
            <Provider store={store}>{children}</Provider>
        </QueryClientProvider>
    );
}
