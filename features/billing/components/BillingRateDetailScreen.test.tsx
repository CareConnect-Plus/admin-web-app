import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { format, parseISO } from "date-fns";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import {
    EMPTY_RATES_STUB,
    RATES_STUB,
    setRatesStub,
} from "@/features/billing/stubs/billingRates";
import { toIsoDate } from "@/lib/format";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { BillingRateDetailScreen } from "./BillingRateDetailScreen";

// covers: spec 0025, Figma 4604:120415 (no change waiting), 4604:120549 (one
// waiting), the update dialog 4604:120732 and the cancel dialog 4604:120807

const notFound = vi.hoisted(() =>
    vi.fn(() => {
        throw new Error("NOT_FOUND");
    }),
);
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    notFound,
}));

const SUPER_ADMIN = stubAdminUser("platform@careconnect.test");
const [ENTERPRISE, PROFESSIONAL] = RATES_STUB.map(d => d.plan.id);

function renderScreen(planId: string, admin: AdminUser = SUPER_ADMIN) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(admin));
    render(
        <NuqsTestingAdapter hasMemory>
            <TestProviders store={store}>
                <BillingRateDetailScreen planId={planId} />
            </TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
}

const region = (name: string) => within(screen.getByRole("region", { name }));
const value = (card: string, label: string) =>
    region(card).getByText(label, { selector: "dt" }).nextElementSibling;
const history = () =>
    region("Rate configuration history").getAllByRole("row").slice(1);
const button = (name: string) => screen.getByRole("button", { name });

async function pickDay(
    user: ReturnType<typeof userEvent.setup>,
    dialog: ReturnType<typeof within>,
    day: "today" | "next month",
) {
    await user.click(dialog.getByRole("button", { name: /^Effective Date/ }));
    if (day === "next month") {
        await user.click(
            await screen.findByRole("button", { name: /next month/i }),
        );
        await user.click(screen.getByRole("button", { name: /\b15 / }));
        return;
    }
    const today = format(parseISO(toIsoDate(new Date())), "d MMMM yyyy");
    await user.click(
        await screen.findByRole("button", {
            name: new RegExp(`\\b${today}`),
        }),
    );
}

beforeEach(() => setRatesStub(RATES_STUB));

describe("BillingRateDetailScreen", () => {
    it("shows the current rate, the waiting change and every version", () => {
        renderScreen(PROFESSIONAL);

        expect(
            screen.getByRole("heading", {
                level: 1,
                name: /Professional Plan/,
            }),
        ).toBeVisible();
        const now = "Current billing rates";
        expect(value(now, "Plan")).toHaveTextContent("Professional Plan");
        expect(value(now, "Assigned tenants")).toHaveTextContent("2");
        expect(value(now, "Monthly fee")).toHaveTextContent("₦185,000");
        expect(value(now, "Updated by")).toHaveTextContent("John Akinola");
        const next = "Scheduled rate changes";
        expect(value(next, "New monthly fee")).toHaveTextContent("₦190,000");
        expect(value(next, "New overage per carer")).toHaveTextContent("₦800");
        expect(value(next, "Effective date")).toHaveTextContent("27 Jan 2027");

        const rows = history();
        expect(rows).toHaveLength(5);
        expect(rows[0]).toHaveTextContent("Scheduled");
        expect(rows[1]).toHaveTextContent("Active");
        expect(rows[4]).toHaveTextContent("Superseded");
        expect(
            screen.queryByRole("button", { name: "Update Rate" }),
        ).not.toBeInTheDocument();
    });

    it("cancels the waiting change after asking, and keeps the current rate", async () => {
        const user = renderScreen(PROFESSIONAL);
        await user.click(button("Cancel Scheduled Rate"));
        const dialog = within(
            await screen.findByRole("alertdialog", {
                name: "Cancel Scheduled Rate Change?",
            }),
        );
        await user.click(
            dialog.getByRole("button", { name: "Cancel Rate Change" }),
        );

        expect(
            await screen.findByText(
                "No scheduled rate changes",
                {},
                { timeout: 3000 },
            ),
        ).toBeInTheDocument();
        expect(history()).toHaveLength(4);
        expect(value("Current billing rates", "Monthly fee")).toHaveTextContent(
            "₦185,000",
        );
        // The Cancel button is gone, so focus lands on the page title.
        await waitFor(() =>
            expect(screen.getByRole("heading", { level: 1 })).toHaveFocus(),
        );
        expect(button("Update Rate")).toBeInTheDocument();
    });

    it("schedules an update with a later date", async () => {
        const user = renderScreen(ENTERPRISE);
        await user.click(button("Update Rate"));
        const dialog = within(
            await screen.findByRole("dialog", { name: "Update Billing Rate" }),
        );
        expect(dialog.getByLabelText("Plan Name")).toBeDisabled();
        expect(dialog.getByLabelText("Plan Name")).toHaveValue("Enterprise");
        const fee = dialog.getByLabelText("Monthly Fee");
        expect(fee).toHaveValue("₦450,000");
        await user.clear(fee);
        await user.type(fee, "500000");
        await pickDay(user, dialog, "next month");
        await user.click(
            dialog.getByRole("button", { name: "Update Billing Rate" }),
        );

        await screen.findByRole(
            "button",
            { name: "Cancel Scheduled Rate" },
            { timeout: 3000 },
        );
        expect(
            value("Scheduled rate changes", "New monthly fee"),
        ).toHaveTextContent("₦500,000");
        expect(value("Current billing rates", "Monthly fee")).toHaveTextContent(
            "₦450,000",
        );
        expect(history()).toHaveLength(5);
    });

    it("applies an update dated today at once", async () => {
        const user = renderScreen(ENTERPRISE);
        await user.click(button("Update Rate"));
        const dialog = within(
            await screen.findByRole("dialog", { name: "Update Billing Rate" }),
        );
        const fee = dialog.getByLabelText("Monthly Fee");
        await user.clear(fee);
        await user.type(fee, "500000");
        await pickDay(user, dialog, "today");
        await user.click(
            dialog.getByRole("button", { name: "Update Billing Rate" }),
        );

        await waitFor(
            () =>
                expect(
                    value("Current billing rates", "Monthly fee"),
                ).toHaveTextContent("₦500,000"),
            { timeout: 3000 },
        );
        expect(history()[0]).toHaveTextContent("Active");
        expect(history()[1]).toHaveTextContent("Superseded");
        expect(
            screen.getByText("No scheduled rate changes"),
        ).toBeInTheDocument();
    });

    it("drops the edits on Cancel", async () => {
        const user = renderScreen(ENTERPRISE);
        await user.click(button("Update Rate"));
        await user.type(await screen.findByLabelText("Annual Fee"), "9");
        await user.click(button("Cancel"));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        await user.click(button("Update Rate"));
        expect(await screen.findByLabelText("Annual Fee")).toHaveValue(
            "₦4,860,000",
        );
    });

    it("offers a first rate when the plan has none", () => {
        setRatesStub(EMPTY_RATES_STUB);
        renderScreen(ENTERPRISE);
        expect(screen.getByText("No active billing rate")).toBeInTheDocument();
        expect(screen.getByText("No rate versions yet")).toBeInTheDocument();
        expect(button("Configure Rate")).toBeInTheDocument();
    });

    // covers: AC-7
    it("keeps the waiting change when the question is dismissed", async () => {
        const user = renderScreen(PROFESSIONAL);
        await user.click(button("Cancel Scheduled Rate"));
        await user.click(
            within(await screen.findByRole("alertdialog")).getByRole("button", {
                name: "Cancel",
            }),
        );
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
        expect(history()).toHaveLength(5);
        expect(button("Cancel Scheduled Rate")).toBeInTheDocument();
    });

    it("warns that cancelling a first rate leaves the plan without one", async () => {
        const waiting = RATES_STUB[1];
        setRatesStub([
            { ...waiting, current: null, history: [waiting.scheduled!] },
        ]);
        const user = renderScreen(PROFESSIONAL);
        expect(
            screen.getByText(
                "This plan's first rate has not taken effect yet.",
            ),
        ).toBeInTheDocument();
        await user.click(button("Cancel Scheduled Rate"));
        const dialog = await screen.findByRole("alertdialog");
        expect(dialog).toHaveTextContent("The plan will have no billing rate.");
        await user.click(
            within(dialog).getByRole("button", { name: "Cancel Rate Change" }),
        );
        expect(
            await screen.findByText(
                "No rate versions yet",
                {},
                { timeout: 3000 },
            ),
        ).toBeInTheDocument();
        expect(button("Configure Rate")).toBeInTheDocument();
    });

    it("hides the actions without write access", () => {
        renderScreen(PROFESSIONAL, {
            ...SUPER_ADMIN,
            permissions: ["SUBSCRIPTION_BILLING.read"],
        });
        expect(history()).toHaveLength(5);
        expect(
            screen.queryByRole("button", { name: /Update|Cancel|Configure/ }),
        ).not.toBeInTheDocument();
    });

    it("shows not found for an unknown plan", () => {
        const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() => renderScreen("nope")).toThrow("NOT_FOUND");
        quiet.mockRestore();
    });
});
