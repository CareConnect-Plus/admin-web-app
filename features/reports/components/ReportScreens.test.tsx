import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it } from "vitest";

import { login, logout } from "@/features/auth/reducer/authSlice";
import { OperationalScreen } from "@/features/reports/components/operational/OperationalScreen";
import { SatisfactionScreen } from "@/features/reports/components/satisfaction/SatisfactionScreen";
import { daysAgo } from "@/features/reports/lib/period";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { store } from "@/redux/store";

// covers: spec 0014 (filter bars, figures, tables, empty states, the Low
// rated view, View visit only for admins who can open Visits)

function renderScreen(
    screenEl: React.ReactNode,
    search = "",
    email = "clinical@careconnect.test",
) {
    store.dispatch(login(stubAdminUser(email)));
    render(
        <NuqsTestingAdapter searchParams={search} hasMemory>
            <TestProviders store={store}>{screenEl}</TestProviders>
        </NuqsTestingAdapter>,
    );
}

afterEach(() => {
    cleanup();
    store.dispatch(logout());
});

const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).parentElement!;

describe("SatisfactionScreen", () => {
    it("shows the header, the range presets with Last 30 days chosen, and the three figures", () => {
        renderScreen(<SatisfactionScreen />);

        expect(
            screen.getByRole("heading", {
                name: "Satisfaction Rating Analytics",
            }),
        ).toBeInTheDocument();
        const range = screen.getByRole("group", { name: "Date Range" });
        expect(
            within(range).getByRole("button", { name: "Last 30 days" }),
        ).toHaveAttribute("aria-pressed", "true");
        expect(figure("Organization average rating")).toHaveTextContent(
            /out of 5 stars/,
        );
        expect(figure("Rated visits covered")).toHaveTextContent(
            /unrated\/skipped excluded from averages/,
        );
        expect(figure("Low-rated visits")).toHaveTextContent(
            "Rated below 3 stars",
        );
        expect(
            screen.getByRole("table", { name: "Carer Rating Overview" }),
        ).toBeInTheDocument();
    });

    it("shows No ratings yet for a carer without ratings", () => {
        renderScreen(<SatisfactionScreen />);
        const table = screen.getByRole("table", {
            name: "Carer Rating Overview",
        });
        const esther = within(table).getByText("Esther Taiwo").closest("tr")!;
        expect(esther).toHaveTextContent("No ratings yet");
        expect(esther).toHaveTextContent("0 Low rated");
    });

    it("lists only carers with a low rated visit on Low rated, each with View visit", async () => {
        const user = userEvent.setup();
        renderScreen(<SatisfactionScreen />, "?range=quarter");

        await user.click(screen.getByRole("button", { name: "Low rated" }));

        const table = screen.getByRole("table", {
            name: "Carer Rating Overview",
        });
        const rows = within(table).getAllByRole("row").slice(1);
        expect(rows.length).toBeGreaterThan(0);
        for (const row of rows) {
            expect(row).not.toHaveTextContent(/^0 Low rated/);
            expect(
                within(row).getByRole("link", { name: /View visit/ }),
            ).toHaveAttribute(
                "href",
                expect.stringContaining("/visits?visit="),
            );
        }
    });

    it("hides View visit from an admin who cannot open Visits", async () => {
        const user = userEvent.setup();
        renderScreen(
            <SatisfactionScreen />,
            "?range=quarter",
            "finance@careconnect.test",
        );
        await user.click(screen.getByRole("button", { name: "Low rated" }));
        expect(
            screen.queryByRole("link", { name: /View visit/ }),
        ).not.toBeInTheDocument();
    });

    it("shows both empty states for a custom range with no ratings", () => {
        renderScreen(
            <SatisfactionScreen />,
            `?range=custom&from=${daysAgo(400)}&to=${daysAgo(390)}`,
        );
        expect(screen.getByText("No data available")).toBeInTheDocument();
        expect(screen.getByText("No report available")).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: /Custom date range/ }),
        ).toBeInTheDocument();
    });
});

describe("OperationalScreen", () => {
    it("opens on Visit summary for the month with its four figures and table", () => {
        renderScreen(<OperationalScreen />);

        expect(
            screen.getByRole("heading", {
                name: "Operational & Care Delivery Reports",
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Export CSV" }),
        ).toBeInTheDocument();
        expect(figure("Total scheduled visits")).toBeInTheDocument();
        expect(figure("On-time arrival rate")).toHaveTextContent(
            "Within 15-min grace window",
        );
        const table = screen.getByRole("table", { name: "Visit Summary" });
        expect(within(table).getAllByText("Completed").length).toBeGreaterThan(
            0,
        );
    });

    it.each([
        ["Carer activity", "Carer Activity Summary", "Active carers deployed"],
        ["Patient outcomes", "Patient Outcomes Summary", "Patients monitored"],
        ["Missed visits", "Missed Visits Log", "Total missed visits"],
        ["Incident summary", "Incident Summary", "Total logged incidents"],
    ])("switches to %s", async (type, title, firstFigure) => {
        const user = userEvent.setup();
        renderScreen(<OperationalScreen />);

        await user.click(screen.getByRole("button", { name: type }));

        expect(screen.getByRole("table", { name: title })).toBeInTheDocument();
        expect(figure(firstFigure)).toBeInTheDocument();
    });

    it("shows the empty state inside the report card for a week with no missed visits", () => {
        renderScreen(<OperationalScreen />, "?report=missed&period=weekly");

        expect(
            screen.getByRole("heading", { name: "Missed Visits Log" }),
        ).toBeInTheDocument();
        expect(screen.getByText("No report available")).toBeInTheDocument();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
        expect(figure("Total missed visits")).toHaveTextContent("0");
    });
});
