import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import authReducer, {
    login,
    logout,
    setPermissions,
} from "@/features/auth/reducer/authSlice";
import type { Permission } from "@/features/permissions/types";

const nav = vi.hoisted(() => ({ pathname: "/", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
    usePathname: () => nav.pathname,
    useRouter: () => ({ replace: nav.replace }),
}));

const { info } = vi.hoisted(() => ({ info: vi.fn() }));
vi.mock("@/lib/notify", () => ({ notify: { info } }));

import { ACCESS_DENIED_MESSAGE, AdminGuard } from "./AdminGuard";

// covers: AC-8 (signed out redirect with next, never renders), AC-11 (deny toast once per visit),
// AC-12 (unmapped is denied, dev warning), AC-13 (home always open), AC-14 (sign out does not redirect),
// AC-15 (permission change re-runs the guard), AC-17 (/kyc for KYC Officer vs Support Agent)

const KYC: Permission[] = [
    "CARE_STAFF.read",
    "CARE_STAFF.write",
    "VISITS_OPERATIONS.read",
];
const SUPPORT: Permission[] = [
    "COMMUNICATION.read",
    "COMMUNICATION.write",
    "VISITS_OPERATIONS.read",
];

function makeStore(permissions?: Permission[]) {
    const store = configureStore({ reducer: { auth: authReducer } });
    if (permissions) {
        store.dispatch(
            login({
                ...stubAdminUser("a@careconnect.test"),
                permissions,
            }),
        );
    }
    return store;
}

function guarded() {
    return (
        <AdminGuard>
            <h1>Protected page</h1>
        </AdminGuard>
    );
}

function setup(
    pathname: string,
    permissions?: Permission[],
    options: { strict?: boolean } = {},
) {
    nav.pathname = pathname;
    const store = makeStore(permissions);
    const view = render(<Provider store={store}>{guarded()}</Provider>, {
        reactStrictMode: options.strict,
    });
    const goTo = (next: string) => {
        nav.pathname = next;
        view.rerender(<Provider store={store}>{guarded()}</Provider>);
    };
    return { ...view, store, goTo };
}

beforeEach(() => {
    nav.replace.mockClear();
    info.mockClear();
    window.history.replaceState({}, "", "/");
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe("AdminGuard while signed out", () => {
    it("sends the visitor to sign in with the page and query as next", () => {
        window.history.replaceState({}, "", "/kyc?tab=pending");
        setup("/kyc");
        expect(nav.replace).toHaveBeenCalledWith(
            "/sign-in?next=%2Fkyc%3Ftab%3Dpending",
        );
    });

    it("never renders the protected page", () => {
        setup("/kyc");
        expect(screen.queryByText("Protected page")).not.toBeInTheDocument();
    });

    it("sends a platform only page to platform sign in (spec 0002 AC-16)", () => {
        window.history.replaceState({}, "", "/tenants/abc");
        setup("/tenants/abc");
        expect(nav.replace).toHaveBeenCalledWith(
            "/platform/sign-in?next=%2Ftenants%2Fabc",
        );
    });

    it("redirects to sign in from home too", () => {
        setup("/");
        expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2F");
        expect(info).not.toHaveBeenCalled();
    });
});

describe("AdminGuard while signed in", () => {
    it("renders the page when the admin may open it", () => {
        setup("/kyc", KYC);
        expect(screen.getByText("Protected page")).toBeInTheDocument();
        expect(nav.replace).not.toHaveBeenCalled();
        expect(info).not.toHaveBeenCalled();
    });

    it("sends the admin home with the access denied toast when denied", () => {
        setup("/kyc", SUPPORT);
        expect(screen.queryByText("Protected page")).not.toBeInTheDocument();
        expect(nav.replace).toHaveBeenCalledWith("/");
        expect(info).toHaveBeenCalledTimes(1);
        expect(info).toHaveBeenCalledWith(ACCESS_DENIED_MESSAGE);
        expect(ACCESS_DENIED_MESSAGE).toBe(
            "You do not have access to that page.",
        );
    });

    it("always renders home, even with no permissions", () => {
        setup("/", []);
        expect(screen.getByText("Protected page")).toBeInTheDocument();
        expect(nav.replace).not.toHaveBeenCalled();
    });

    it("treats an unmapped page as denied", () => {
        setup("/scratch", KYC);
        expect(screen.queryByText("Protected page")).not.toBeInTheDocument();
        expect(nav.replace).toHaveBeenCalledWith("/");
        expect(info).toHaveBeenCalledWith(ACCESS_DENIED_MESSAGE);
    });

    it("warns about an unmapped page in development", () => {
        vi.stubEnv("NODE_ENV", "development");
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        setup("/scratch", KYC);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn).toHaveBeenCalledWith(
            "[permissions] No ROUTE_PERMISSIONS entry for /scratch. Access denied.",
        );
    });

    it("does not warn about an unmapped page outside development", () => {
        vi.stubEnv("NODE_ENV", "production");
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        setup("/scratch", KYC);
        expect(warn).not.toHaveBeenCalled();
    });

    it("does not warn about a mapped page the admin is denied", () => {
        vi.stubEnv("NODE_ENV", "development");
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        setup("/kyc", SUPPORT);
        expect(warn).not.toHaveBeenCalled();
    });

    it("toasts once under Strict Mode's double effect", () => {
        setup("/kyc", SUPPORT, { strict: true });
        expect(info).toHaveBeenCalledTimes(1);
    });

    it("toasts again on a later denied visit to the same page", () => {
        const { goTo } = setup("/kyc", SUPPORT);
        goTo("/");
        goTo("/kyc");
        expect(info).toHaveBeenCalledTimes(2);
    });

    it("does not toast again while still on the same denied page", () => {
        const { store } = setup("/kyc", SUPPORT);
        act(() => {
            store.dispatch(setPermissions(["COMMUNICATION.read"]));
        });
        expect(info).toHaveBeenCalledTimes(1);
    });
});

describe("AdminGuard on a permission change", () => {
    it("sends the admin home with the toast when they lose the current page", () => {
        const { store } = setup("/kyc", KYC);
        expect(screen.getByText("Protected page")).toBeInTheDocument();

        act(() => {
            store.dispatch(setPermissions([]));
        });

        expect(screen.queryByText("Protected page")).not.toBeInTheDocument();
        expect(nav.replace).toHaveBeenCalledWith("/");
        expect(info).toHaveBeenCalledWith(ACCESS_DENIED_MESSAGE);
    });

    it("shows the page as soon as they gain access", () => {
        const { store } = setup("/kyc", []);
        act(() => {
            store.dispatch(setPermissions(["CARE_STAFF.read"]));
        });
        expect(screen.getByText("Protected page")).toBeInTheDocument();
    });
});

describe("AdminGuard on sign out", () => {
    it("hides the page and leaves navigation to whoever signed out", () => {
        const { store } = setup("/kyc", KYC);
        nav.replace.mockClear();

        act(() => {
            store.dispatch(logout());
        });

        expect(screen.queryByText("Protected page")).not.toBeInTheDocument();
        expect(nav.replace).not.toHaveBeenCalled();
    });

    it("redirects with next on a later signed out visit", () => {
        const { store, goTo } = setup("/", KYC);
        act(() => {
            store.dispatch(logout());
        });
        nav.replace.mockClear();

        goTo("/kyc");

        expect(nav.replace).toHaveBeenCalledWith("/sign-in?next=%2Fkyc");
    });

    it("toasts again for the same denied page after signing out and back in", () => {
        const { store, goTo } = setup("/kyc", SUPPORT);
        act(() => {
            store.dispatch(logout());
        });
        act(() => {
            store.dispatch(
                login({
                    ...stubAdminUser("a@careconnect.test"),
                    permissions: SUPPORT,
                }),
            );
        });
        goTo("/kyc");
        expect(info).toHaveBeenCalledTimes(2);
    });
});
