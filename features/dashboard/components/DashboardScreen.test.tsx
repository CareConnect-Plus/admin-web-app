import { configureStore } from "@reduxjs/toolkit";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { TestProviders } from "@/lib/test/TestProviders";

import { DashboardScreen } from "./DashboardScreen";

// covers: the operational dashboard UI on stub data (no spec yet)

function renderDashboard() {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser("admin@tenant.com")));
    return render(
        <NuqsTestingAdapter hasMemory>
            <TestProviders store={store}>
                <DashboardScreen />
            </TestProviders>
        </NuqsTestingAdapter>,
    );
}

describe("DashboardScreen", () => {
    it("shows the headline figures as label and value pairs", () => {
        renderDashboard();
        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Operational Dashboard",
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByText("Active visits", { selector: "dt" })
                .nextElementSibling,
        ).toHaveTextContent("18");
        expect(
            screen.getByText("Scheduled vs Actual").nextElementSibling,
        ).toHaveTextContent("83 of 96");
        expect(
            screen.getByText("Patients with no visit today").parentElement,
        ).toHaveTextContent("Scheduled today, not yet visited");
    });

    it("names the tenant and derives the visit cap figures", () => {
        renderDashboard();
        const cap = screen.getByRole("region", {
            name: "Subscription Visit Cap Utilization",
        });
        expect(cap).toHaveTextContent("for Bright Care.");
        const legend = within(cap).getByLabelText("Visit cap usage");
        expect(legend).toHaveTextContent("Used1,200");
        expect(legend).toHaveTextContent("Remaining300");
        expect(cap).toHaveTextContent("80%");
        expect(cap).toHaveTextContent("Enterprise (1,500 Monthly Visits)");
    });

    it("shows carer shift shares to one decimal place", () => {
        renderDashboard();
        const carers = screen.getByRole("region", {
            name: "Carers On shift vs Off shift",
        });
        expect(carers).toHaveTextContent("38 Active Staff");
        expect(carers).toHaveTextContent("24 (63.2%)");
        expect(carers).toHaveTextContent("14 (36.8%)");
    });

    it("pages the active visits six at a time", async () => {
        renderDashboard();
        const table = screen.getByRole("table", { name: "Active visits" });
        // header row plus six visits
        expect(within(table).getAllByRole("row")).toHaveLength(7);
        expect(within(table).getByText("Amina Okafor")).toBeInTheDocument();
        expect(within(table).getByText("1h 05m")).toBeInTheDocument();

        const pages = screen.getByRole("navigation", {
            name: "Active visits pages",
        });
        expect(pages).toHaveTextContent("Page 1 of 3");
        await userEvent.click(
            within(pages).getByRole("button", { name: /Next/ }),
        );
        expect(pages).toHaveTextContent("Page 2 of 3");
        expect(
            within(table).queryByText("Amina Okafor"),
        ).not.toBeInTheDocument();
    });
});
