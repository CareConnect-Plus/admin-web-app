import { configureStore } from "@reduxjs/toolkit";
import { cleanup, render, screen } from "@testing-library/react";
import type * as React from "react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import type { Portal } from "@/lib/api/types";
import NotificationSettingsPage from "@/app/(admin)/settings/notifications/page";
import OrganizationSettingsPage from "@/app/(admin)/settings/page";
import StaffConfigurationPage from "@/app/(admin)/settings/staff/page";
import { PERMISSIONS } from "@/features/permissions/types";

import { ComingSoonPage } from "./ComingSoonPage";

// covers: spec 0004 AC-18 (title from the portal's own label)

function renderFor(portal: Portal, page: string | React.ReactElement) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(
        login({
            ...stubAdminUser(
                portal === "PLATFORM"
                    ? "platform@careconnect.test"
                    : "admin@careconnect.test",
            ),
            permissions: [...PERMISSIONS],
        }),
    );
    render(
        <Provider store={store}>
            {typeof page === "string" ? <ComingSoonPage href={page} /> : page}
        </Provider>,
    );
}

describe("ComingSoonPage", () => {
    it("titles /roles by the Tenant label in the Tenant portal", () => {
        renderFor("TENANT", "/roles");
        expect(
            screen.getByRole("heading", { level: 1, name: "Role management" }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Role management is being built. Check back soon.",
            ),
        ).toBeInTheDocument();
    });

    it("titles /roles by the Platform label in the Platform portal", () => {
        renderFor("PLATFORM", "/roles");
        expect(
            screen.getByRole("heading", { level: 1, name: "Roles" }),
        ).toBeInTheDocument();
    });

    it("says the page is on the way", () => {
        renderFor("PLATFORM", "/tenants");
        expect(screen.getByText("This page is on the way")).toBeInTheDocument();
    });

    // covers: spec 0028 (left the platform menu, still open by address)
    it.each([
        ["Staff Configuration", <StaffConfigurationPage key="staff" />],
        ["Notification Settings", <NotificationSettingsPage key="notify" />],
    ])("titles %s on both portals", (title, page) => {
        for (const portal of ["PLATFORM", "TENANT"] as const) {
            renderFor(portal, page);
            expect(
                screen.getByRole("heading", { level: 1, name: title }),
            ).toBeInTheDocument();
            cleanup();
        }
    });

    // covers: spec 0032 AC-7 (the tenant portal has the real page)
    it("keeps the organisation settings placeholder on the platform", () => {
        renderFor("PLATFORM", <OrganizationSettingsPage />);
        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Organization Settings",
            }),
        ).toBeInTheDocument();
    });
});
