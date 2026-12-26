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

// The KYC Officer fixture: People & Care only.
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
            activeHref: null,
            activeEntry: null,
        });
    });

    it("lists only the entries the admin may open", () => {
        const { result } = setup("/", KYC);

        expect(result.current.visibleNav.map(entry => entry.label)).toEqual([
            "Dashboard",
            "People & Care",
            "Staff Management",
        ]);
    });

    it("marks the section that holds the current page as active", () => {
        const { result } = setup("/users", KYC);

        expect(result.current.activeHref).toBe("/users");
        expect(result.current.activeEntry?.label).toBe("People & Care");
    });

    it("has no active item on a path outside the sidebar", () => {
        const { result } = setup("/billing", KYC);

        expect(result.current.activeHref).toBeNull();
        expect(result.current.activeEntry).toBeNull();
    });
});
