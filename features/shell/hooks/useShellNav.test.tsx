import { configureStore } from "@reduxjs/toolkit";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { Permission } from "@/features/permissions/types";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

import { useShellNav } from "./useShellNav";

// covers: spec 0004 AC-6 (visible entries follow permissions), AC-7 (active item follows the path)

// The KYC Officer fixture: Care & Staff only.
const KYC: Permission[] = stubAdminUser("kyc@careconnect.test").permissions;

function setup(pathname: string, permissions?: Permission[]) {
    nav.pathname = pathname;
    const store = configureStore({ reducer: { auth: authReducer } });
    if (permissions) {
        store.dispatch(
            login({ ...stubAdminUser("a@careconnect.test"), permissions }),
        );
    }
    return renderHook(() => useShellNav(), {
        wrapper: ({ children }) => (
            <TestProviders store={store}>{children}</TestProviders>
        ),
    });
}

beforeEach(() => {
    nav.pathname = "/";
});

describe("useShellNav", () => {
    it("is empty when signed out", () => {
        const { result } = setup("/kyc");

        expect(result.current).toEqual({
            visibleNav: [],
            accountNav: null,
            activeHref: null,
            activeEntry: null,
        });
    });

    it("lists only the entries the admin may open", () => {
        const { result } = setup("/", KYC);

        expect(result.current.visibleNav.map(entry => entry.label)).toEqual([
            "Dashboard",
            "Staff Management",
        ]);
    });

    it("marks the section that holds the current page as active", () => {
        const { result } = setup("/staff/types", KYC);

        expect(result.current.activeHref).toBe("/staff/types");
        expect(result.current.activeEntry?.label).toBe("Staff Management");
    });

    it("finds a tenant settings page behind the account card, not in the sidebar", () => {
        const { result } = setup(
            "/settings/sessions/123",
            stubAdminUser("anyone@careconnect.test").permissions,
        );

        expect(result.current.visibleNav.map(e => e.label)).not.toContain(
            "Settings",
        );
        expect(result.current.activeHref).toBe("/settings/sessions");
        expect(result.current.activeEntry?.label).toBe("Settings");
    });

    it("has no active item on a path outside the sidebar", () => {
        const { result } = setup("/billing", KYC);

        expect(result.current.activeHref).toBeNull();
        expect(result.current.activeEntry).toBeNull();
    });
});
