import { configureStore } from "@reduxjs/toolkit";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { HomeScreen } from "@/features/dashboard/components/HomeScreen";
import {
    EMPTY_PLATFORM_DASHBOARD,
    EMPTY_TENANT_OVERVIEW,
} from "@/features/dashboard/stubs/platformDashboard";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { PlatformDashboardScreen } from "./PlatformDashboardScreen";

// covers: the Super Admin dashboard UI, Figma 4604:119033 (filled) and
// 4604:118917 (empty)

function renderAs(ui: React.ReactElement, email = "platform@careconnect.test") {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser(email)));
    render(
        <NuqsTestingAdapter hasMemory>
            <TestProviders store={store}>{ui}</TestProviders>
        </NuqsTestingAdapter>,
    );
}

const region = (name: string) => screen.getByRole("region", { name });
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;

describe("Super Admin dashboard", () => {
    it("is the platform admin's home, with every section filled", () => {
        renderAs(<HomeScreen />);

        expect(
            screen.getByRole("heading", { level: 1, name: "Dashboard" }),
        ).toBeInTheDocument();
        expect(figure("Total tenants")).toHaveTextContent("128");
        expect(figure("Suspended tenants")).toHaveTextContent("12");

        const alerts = region("Subscription Expiry Alerts");
        expect(within(alerts).getAllByRole("listitem")).toHaveLength(3);
        expect(alerts).toHaveTextContent("2 days left");
        expect(alerts).toHaveTextContent("Renews 22 Dec 2026");

        expect(region("Carers On shift vs Off shift")).toHaveTextContent(
            "24 (63.2%)",
        );
        expect(screen.getByText("Page 1 of 10")).toBeInTheDocument();
    });

    it("filters the tenants by tab and turns the page", async () => {
        const user = userEvent.setup();
        renderAs(<HomeScreen />);

        await user.click(screen.getByRole("button", { name: "Next" }));
        expect(screen.getByText("Page 2 of 10")).toBeInTheDocument();
        expect(screen.queryByText("Bright Care")).not.toBeInTheDocument();

        await user.click(screen.getByRole("tab", { name: "Suspended" }));
        const table = screen.getByRole("table", { name: "Tenant overview" });
        expect(table).toHaveTextContent("HavenCare Services");
        expect(within(table).queryByText("Active")).not.toBeInTheDocument();
        expect(screen.getByText(/^Page 1 of/)).toBeInTheDocument();
    });

    it("shows both empty states when there are no tenants", () => {
        renderAs(
            <PlatformDashboardScreen
                dashboard={EMPTY_PLATFORM_DASHBOARD}
                tenants={EMPTY_TENANT_OVERVIEW}
            />,
        );

        expect(
            screen.getByText("No subscription expiry alerts"),
        ).toBeInTheDocument();
        expect(screen.getByText("No tenants yet")).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Provision Tenant" }),
        ).toBeInTheDocument();
        expect(screen.getAllByText("0 (0%)")).toHaveLength(2);
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    });

    it("hides the links an admin may not follow", () => {
        renderAs(
            <PlatformDashboardScreen
                dashboard={EMPTY_PLATFORM_DASHBOARD}
                tenants={EMPTY_TENANT_OVERVIEW}
            />,
            "viewer@careconnect.test",
        );

        expect(
            screen.queryByRole("link", { name: /view all/i }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole("link", { name: "Provision Tenant" }),
        ).not.toBeInTheDocument();
    });
});
