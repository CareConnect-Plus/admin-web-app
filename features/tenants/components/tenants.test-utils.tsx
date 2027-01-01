import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";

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
    }: { search?: string; permissions?: Permission[] } = {},
) {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", PLATFORM_ADMIN),
        }),
    );
    const admin = stubAdminUser(PLATFORM_ADMIN);
    const store = configureStore({
        reducer: { auth: authReducer, payments: paymentsReducer },
    });
    store.dispatch(login(permissions ? { ...admin, permissions } : admin));
    render(
        <NuqsTestingAdapter hasMemory searchParams={search}>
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

export const button = (name: string) => screen.getByRole("button", { name });
