import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import {
    HEALTHY_STUB,
    NOT_SET_UP_STUB,
} from "@/features/monitoring/stubs/health";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { PlatformHealthScreen } from "./PlatformHealthScreen";

// covers: spec 0024, Figma 4604:120868 (past its limits), 4604:121128
// (healthy), 4604:121388 (not set up), 4604:121414 (unavailable) and the
// thresholds dialog 4604:120824 and 4604:120846

const SUPER_ADMIN = "platform@careconnect.test";
/** Platform portal, and only reads Platform Monitoring. */
const READER = "access@careconnect.test";

function renderScreen(
    props: React.ComponentProps<typeof PlatformHealthScreen> = {},
    email = SUPER_ADMIN,
) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser(email)));
    render(
        <TestProviders store={store}>
            <PlatformHealthScreen {...props} />
        </TestProviders>,
    );
    return userEvent.setup();
}

const panel = (name: string) => within(screen.getByRole("region", { name }));
const title = () => screen.getByRole("heading", { name: "Platform Health" });
/** The page's section, not the scroll region inside it with the same name. */
const queues = () =>
    within(
        screen.getAllByRole("region", {
            name: "Background Job Queue Status",
        })[0],
    );
const queueRow = (name: string) =>
    queues().getByRole("rowheader", { name }).parentElement!;
const openForm = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(
        screen.getAllByRole("button", { name: "Configure Threshold" })[0],
    );
    return within(await screen.findByRole("dialog"));
};

describe("PlatformHealthScreen", () => {
    it.each([
        ["API uptime & Latency", "99.98%+0.01%vs. last hour"],
        ["Avg response time", "185ms−12msvs. last hour"],
        ["BLE device sync rate", "98.4%+0.3%vs. last hour"],
        ["Active user sessions", "1,284+5%vs. last hour"],
    ])("shows %s and its change since the last hour", (label, text) => {
        renderScreen();

        expect(screen.getByText(label).parentElement).toHaveTextContent(
            `${label}${text}`,
        );
    });

    it("shows what is past its limit", () => {
        renderScreen();

        expect(
            panel("API Uptime & Response time").getByText(
                /above the 300ms threshold/,
            ),
        ).toBeInTheDocument();
        expect(
            panel("Error rate").getByText("2.0%", { selector: "p" }),
        ).toBeInTheDocument();
        expect(
            panel("Error rate").getByText("Above threshold"),
        ).toBeInTheDocument();
        const database = panel("Database connection health");
        expect(database.getByText("Critical")).toBeInTheDocument();
        expect(database.getByText("88% (176 / 200)")).toBeInTheDocument();
        expect(queueRow("BLE Sync Worker")).toHaveTextContent("14Critical");
        expect(queueRow("Notifications")).toHaveTextContent("0Healthy");
    });

    it("shows a healthy platform, with nothing to retry", () => {
        renderScreen({ initialHealth: HEALTHY_STUB });

        expect(screen.queryByText("Critical")).not.toBeInTheDocument();
        expect(screen.getByText("Within threshold")).toBeInTheDocument();
        expect(
            screen.getByText(/within the 300ms threshold/),
        ).toBeInTheDocument();
        const retry = screen.getByRole("button", { name: "Retry failed" });
        expect(retry).toHaveAttribute("aria-disabled", "true");
        expect(retry).toHaveAccessibleDescription("No failed jobs");
    });

    it("queues failed jobs again and keeps focus in the panel", async () => {
        const user = renderScreen();

        await user.click(screen.getByRole("button", { name: "Retry failed" }));

        expect(queueRow("BLE Sync Worker")).toHaveTextContent(
            "BLE Sync Worker541292,4180Healthy",
        );
        expect(
            screen.getByRole("heading", {
                name: "Background Job Queue Status",
            }),
        ).toHaveFocus();
    });

    it("sets up monitoring from the empty state", async () => {
        const user = renderScreen({ initialHealth: NOT_SET_UP_STUB });
        expect(
            screen.getByText("Platform monitoring is not set up yet"),
        ).toBeInTheDocument();

        const form = await openForm(user);
        const submit = () =>
            form.getByRole("button", { name: "Configure Threshold" });
        expect(submit()).toHaveAttribute("aria-disabled", "true");

        await user.type(
            form.getByLabelText("Max API Response Time (ms)"),
            "200",
        );
        await user.type(form.getByLabelText("Min API Uptime (%)"), "99.9%");
        await user.type(form.getByLabelText("Max Failed Jobs"), "10");
        await user.type(form.getByLabelText("Max 24h Error Rate (%)"), "101");
        await user.click(submit());

        expect(
            await form.findByText("Enter a percentage from 0 to 100"),
        ).toBeInTheDocument();
        expect(
            form.getByText("Enter the minimum BLE sync success rate"),
        ).toBeInTheDocument();

        const errorRate = form.getByLabelText("Max 24h Error Rate (%)");
        await user.clear(errorRate);
        await user.type(errorRate, "1.2%");
        await user.type(
            form.getByLabelText("Min BLE Sync Success Rate (%)"),
            "99",
        );
        await user.click(submit());

        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        // The new limits judge every panel.
        expect(screen.getByText("Above threshold")).toBeInTheDocument();
        expect(
            screen.getByText(/above the 200ms threshold/),
        ).toBeInTheDocument();
        expect(
            panel("BLE device overall health").getByText("Critical"),
        ).toBeInTheDocument();
        await waitFor(() => expect(title()).toHaveFocus());
    });

    it("opens the form on the saved limits and drops edits on Cancel", async () => {
        const user = renderScreen();

        let form = await openForm(user);
        const field = form.getByLabelText("Max API Response Time (ms)");
        expect(field).toHaveValue("300ms");
        await user.clear(field);
        await user.type(field, "900");
        await user.click(form.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );

        form = await openForm(user);
        expect(form.getByLabelText("Max API Response Time (ms)")).toHaveValue(
            "300ms",
        );
    });

    it("says when the feed is down, and recovers on Retry now", async () => {
        const user = renderScreen({ initialHealth: null });

        expect(screen.getByRole("alert")).toHaveTextContent(
            "Health data unavailable",
        );
        expect(
            screen.getByRole("button", { name: "Configure Threshold" }),
        ).toHaveAccessibleDescription("Health data is unavailable");

        await user.click(screen.getByRole("button", { name: "Retry now" }));

        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        expect(screen.getByText("Within threshold")).toBeInTheDocument();
        expect(title()).toHaveFocus();
    });

    it("copes with readings the server does not have", () => {
        renderScreen({
            initialHealth: {
                ...HEALTHY_STUB,
                successPercent: null,
                averageResponseMs: null,
                errorRatePercent: null,
                bleSync: null,
                series: [],
                queues: [],
            },
        });

        expect(screen.getAllByText("No readings yet")).toHaveLength(2);
        expect(screen.getByText("No job queues to show")).toBeInTheDocument();
        expect(screen.getAllByText("Not available").length).toBeGreaterThan(3);
    });
});

describe("access", () => {
    it("hides both write controls from an admin who can only read", () => {
        renderScreen({}, READER);

        expect(title()).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Configure Threshold" }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Retry failed" }),
        ).not.toBeInTheDocument();
    });

    it("opens for the platform portal only", () => {
        const { permissions } = stubAdminUser(SUPER_ADMIN);
        expect(resolveRouteAccess("/monitoring", permissions, "PLATFORM")).toBe(
            "allow",
        );
        expect(resolveRouteAccess("/monitoring", permissions, "TENANT")).toBe(
            "deny",
        );
    });
});
