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
    PLATFORM_DASHBOARD_STUB,
    TENANT_OVERVIEW_STUB,
} from "@/features/dashboard/stubs/platformDashboard";
import type {
    PlatformTenant,
    TenantOverviewRow,
} from "@/features/dashboard/types";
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

    // covers: spec 0021
    it("opens Subscription Renewals from the expiry alerts", () => {
        renderAs(<HomeScreen />);
        expect(
            screen.getByRole("link", {
                // jsdom drops the space before the hidden words.
                name: /^View all\s*subscription renewals$/,
            }),
        ).toHaveAttribute("href", "/renewals");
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

describe("tenant plan filter", () => {
    const plansShown = () => {
        const table = screen.getByRole("table", { name: "Tenant overview" });
        const [, ...rows] = within(table).getAllByRole("row");
        return rows.map(row => within(row).getAllByRole("cell")[2].textContent);
    };

    it("applies a plan from page 1, then resets to every plan", async () => {
        const user = userEvent.setup();
        renderAs(<HomeScreen />);
        await user.click(screen.getByRole("button", { name: "Next" }));
        expect(screen.getByText("Page 2 of 10")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Filters" }));
        await user.click(await screen.findByRole("combobox", { name: "Plan" }));
        await user.click(
            await screen.findByRole("option", { name: "Starter" }),
        );
        // Nothing changes until Apply.
        expect(screen.getByText("Page 2 of 10")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Apply" }));

        // 1 Figma row and 15 generated rows are on Starter: 16 in pages of 5.
        expect(await screen.findByText("Page 1 of 4")).toBeInTheDocument();
        expect(plansShown()).toEqual(Array(5).fill("Starter"));

        // jsdom drops the spaces between the count badge's spans.
        await user.click(
            await screen.findByRole("button", { name: /Filters.*1\s*active/ }),
        );
        await user.click(await screen.findByRole("button", { name: "Reset" }));

        expect(await screen.findByText("Page 1 of 10")).toBeInTheDocument();
        expect(new Set(plansShown()).size).toBeGreaterThan(1);
        expect(
            await screen.findByRole("button", { name: "Filters" }),
        ).toBeInTheDocument();
    });
});

describe("expiry alert badge", () => {
    function renderAlert(fields: Partial<PlatformTenant>) {
        const tenant = {
            ...PLATFORM_DASHBOARD_STUB.expiringSoon[0],
            ...fields,
        };
        renderAs(
            <PlatformDashboardScreen
                dashboard={{
                    ...PLATFORM_DASHBOARD_STUB,
                    expiringSoon: [tenant],
                }}
            />,
        );
        return within(region("Subscription Expiry Alerts")).getByRole(
            "listitem",
        );
    }

    it.each([
        [-1, "Expired", "danger"],
        [0, "Expires today", "danger"],
        [1, "1 day left", "danger"],
        [7, "7 days left", "danger"],
        [8, "8 days left", "warning"],
    ])("reads %i days as %s in the %s tone", (daysLeft, text, tone) => {
        const badge = within(renderAlert({ daysLeft })).getByText(text);
        expect(badge).toHaveAttribute("data-tone", tone);
    });

    it("leaves out what the backend sends as null", () => {
        const alert = renderAlert({
            daysLeft: null,
            planName: null,
            monthlyFee: null,
            renewalDate: null,
        });
        expect(alert).toHaveTextContent(/^HavenCare ServicesTen-1003$/);
    });
});

describe("tenant table missing values", () => {
    it("reads a missing plan, renewal and activity as not available", () => {
        const [first] = TENANT_OVERVIEW_STUB;
        const row: TenantOverviewRow = {
            ...first,
            tenant: { ...first.tenant, planName: null, renewalDate: null },
            lastActivityAt: null,
        };
        renderAs(<PlatformDashboardScreen tenants={[row]} />);

        const table = screen.getByRole("table", { name: "Tenant overview" });
        const cells = within(table).getAllByRole("cell");
        // Plan, Renewal and Last Activity.
        for (const index of [2, 6, 7]) {
            expect(cells[index]).toHaveTextContent("Not available");
        }
        expect(within(table).getAllByText("Not available")).toHaveLength(3);
    });
});
