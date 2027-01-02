import { useState } from "react";
import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
    NuqsTestingAdapter,
    type OnUrlUpdateFunction,
} from "nuqs/adapters/testing";

import lostAnnouncementReducer from "@/features/announcements/reducer/lostAnnouncementSlice";
import { authApi } from "@/features/auth/api/authApi";
import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { Thrown } from "@/features/patients/components/patients.test-utils";
import type { Permission } from "@/features/permissions/types";
import paymentsReducer from "@/features/tenants/reducer/paymentsSlice";
import { setSession } from "@/lib/api/session";
import { TestProviders } from "@/lib/test/TestProviders";
import { mockTenantId } from "@/mocks/fixtures/tenants";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";

export const TENANTS_URL = "*/api/v1/admin/sys/tenants";
const PLATFORM_ADMIN = "platform@careconnect.test";

/** Renders a tenant screen for a Platform Owner, or one with `permissions`. */
export async function renderTenants(
    ui: React.ReactNode,
    {
        search = "",
        permissions,
        onUrlUpdate,
    }: {
        search?: string;
        permissions?: Permission[];
        onUrlUpdate?: OnUrlUpdateFunction;
    } = {},
) {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", PLATFORM_ADMIN),
        }),
    );
    const admin = stubAdminUser(PLATFORM_ADMIN);
    const store = configureStore({
        reducer: {
            auth: authReducer,
            lostAnnouncement: lostAnnouncementReducer,
            payments: paymentsReducer,
        },
    });
    store.dispatch(login(permissions ? { ...admin, permissions } : admin));
    render(
        <NuqsTestingAdapter
            hasMemory
            searchParams={search}
            onUrlUpdate={onUrlUpdate}
        >
            <TestProviders store={store}>
                <Thrown>{ui}</Thrown>
            </TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
}

/** The mock API's tenant "Ten-`n`" now. Change it before rendering. */
export function tenantNow(n: number) {
    const found = getMockStore().tenants.find(
        ({ tenant }) => tenant.id === mockTenantId(n),
    );
    if (!found) throw new Error(`No tenant ${n}`);
    return found;
}

/**
 * Two pages in one tab, which share the cache and the store. `goTo` moves
 * between them as the browser's Back button would, also behind a dialog.
 */
export function Pages({ pages }: { pages: Record<string, React.ReactNode> }) {
    const [page, setPage] = useState(Object.keys(pages)[0]);
    return (
        <>
            {Object.keys(pages).map(name => (
                <button key={name} onClick={() => setPage(name)}>
                    {`Go to ${name}`}
                </button>
            ))}
            <div key={page}>{pages[page]}</div>
        </>
    );
}
export const goTo = (page: string) =>
    act(async () => screen.getByText(`Go to ${page}`).click());

export const button = (name: string) => screen.getByRole("button", { name });
