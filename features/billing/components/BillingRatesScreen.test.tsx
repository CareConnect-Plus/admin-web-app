import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import {
    EMPTY_RATES_STUB,
    RATES_STUB,
    setRatesStub,
} from "@/features/billing/stubs/billingRates";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { BillingRatesScreen } from "./BillingRatesScreen";

// covers: spec 0025, Figma 4604:120257 (filled), 4604:120357 (empty) and the
// configure dialog 4604:120707 and 4604:120757

const SUPER_ADMIN = stubAdminUser("platform@careconnect.test");
const READ_ONLY: AdminUser = {
    ...SUPER_ADMIN,
    permissions: ["SUBSCRIPTION_BILLING.read"],
};

function renderScreen({
    admin = SUPER_ADMIN,
    url = "",
}: { admin?: AdminUser; url?: string } = {}) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(admin));
    render(
        <NuqsTestingAdapter hasMemory searchParams={url}>
            <TestProviders store={store}>
                <BillingRatesScreen />
            </TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
}

const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const planNames = () =>
    screen.getAllByRole("link").map(link => link.textContent);
const configureButtons = () =>
    screen.queryAllByRole("button", { name: "Configure Billing Rate" });

beforeEach(() => setRatesStub(RATES_STUB));

describe("BillingRatesScreen", () => {
    it("shows the figures and each plan's rate, linked to its detail", () => {
        renderScreen();

        expect(figure("Configured plans")).toHaveTextContent(/^4$/);
        expect(figure("Scheduled changes")).toHaveTextContent(/^1$/);
        expect(figure("Affected tenants")).toHaveTextContent(/^2$/);
        expect(planNames()).toEqual([
            "Enterprise",
            "Professional",
            "Starter",
            "Legacy",
        ]);

        const row = screen.getByRole("row", { name: /Professional/ });
        for (const text of [
            "₦185,000",
            "₦1,998,000",
            "₦500",
            "₦750",
            "18 Dec 2026",
            "John Akinola",
        ]) {
            expect(row).toHaveTextContent(text);
        }
        expect(
            within(row).getByRole("link", { name: "Professional" }),
        ).toHaveAttribute("href", `/billing/${RATES_STUB[1].plan.id}`);
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    });

    it("greys out Configure, with the reason, once every plan has a rate", () => {
        renderScreen();
        const [configure] = configureButtons();
        expect(configure).toHaveAttribute("aria-disabled", "true");
        expect(configure).toHaveAccessibleDescription(
            "Every plan has a rate. Open a plan to update it.",
        );
    });

    it("filters by effective date from the URL, both ends included", async () => {
        const user = renderScreen({
            url: "?effective=2026-11-16_2026-12-18",
        });
        expect(planNames()).toEqual(["Professional", "Starter"]);
        await user.click(
            screen.getByRole("button", { name: "Clear Effective Date Range" }),
        );
        expect(planNames()).toHaveLength(4);
    });

    it("says when no rate falls in the chosen dates", () => {
        renderScreen({ url: "?effective=2020-01-01_2020-01-31" });
        expect(screen.queryAllByRole("link")).toHaveLength(0);
        expect(
            screen.queryByText("No billing records yet"),
        ).not.toBeInTheDocument();
        expect(figure("Configured plans")).toHaveTextContent(/^4$/);
    });

    it("configures a first rate from the empty state", async () => {
        setRatesStub(EMPTY_RATES_STUB);
        const user = renderScreen();
        expect(screen.getByText("No billing records yet")).toBeVisible();
        expect(figure("Configured plans")).toHaveTextContent(/^0$/);

        await user.click(configureButtons()[1]);
        const dialog = within(
            await screen.findByRole("dialog", {
                name: "Configure Billing Rate",
            }),
        );
        const submit = () =>
            dialog.getByRole("button", { name: "Configure Billing Rate" });
        expect(submit()).toHaveAttribute("aria-disabled", "true");

        await user.type(dialog.getByLabelText("Monthly Fee"), "abc");
        await user.click(submit());
        expect(
            await dialog.findByText("Enter an amount, such as 2500"),
        ).toBeVisible();
        for (const message of [
            "Choose a plan",
            "Enter the annual fee",
            "Enter the overage per patient",
            "Enter the overage per carer",
            "Choose the effective date",
        ]) {
            expect(dialog.getByText(message)).toBeVisible();
        }

        await user.click(dialog.getByRole("combobox", { name: /Plan/ }));
        await user.click(
            await screen.findByRole("option", { name: "Starter" }),
        );
        await user.clear(dialog.getByLabelText("Monthly Fee"));
        await user.type(dialog.getByLabelText("Monthly Fee"), "75000");
        await user.type(dialog.getByLabelText("Annual Fee"), "810,000");
        expect(dialog.getByLabelText("Monthly Fee")).toHaveValue("₦75,000");
        await user.type(dialog.getByLabelText("Overage per Patient"), "650");
        await user.type(dialog.getByLabelText("Overage per Carer"), "0");
        await user.click(
            dialog.getByRole("button", { name: /^Effective Date/ }),
        );
        await user.click(
            await screen.findByRole("button", { name: /next month/i }),
        );
        await user.click(screen.getByRole("button", { name: /\b15 / }));
        await user.click(submit());

        const row = await screen.findByRole(
            "row",
            { name: /Starter/ },
            { timeout: 3000 },
        );
        expect(row).toHaveTextContent("₦810,000");
        expect(row).toHaveTextContent("₦0");
        expect(row).toHaveTextContent(SUPER_ADMIN.fullName);
        // The rate is still waiting, so no plan has an active one yet.
        expect(figure("Configured plans")).toHaveTextContent(/^0$/);
        expect(figure("Scheduled changes")).toHaveTextContent(/^1$/);
        await waitFor(() =>
            expect(screen.queryByRole("combobox")).not.toBeInTheDocument(),
        );

        // Only the plans without a rate can be chosen next.
        await user.click(configureButtons()[0]);
        await user.click(await screen.findByRole("combobox", { name: /Plan/ }));
        expect(
            (await screen.findAllByRole("option")).map(o => o.textContent),
        ).toEqual(["Enterprise", "Professional", "Legacy"]);
    });

    // covers: AC-2
    it("pages ten plans at a time, and a filter falls back to page 1", async () => {
        const [first] = RATES_STUB;
        setRatesStub(
            Array.from({ length: 11 }, (_, i) => {
                const plan = { ...first.plan, id: `p${i}`, name: `Plan ${i}` };
                const current = {
                    ...first.current!,
                    id: `r${i}`,
                    planId: plan.id,
                    planName: plan.name,
                    effectiveDate: i === 10 ? "2026-06-01" : "2026-01-01",
                };
                return { plan, current, scheduled: null, history: [current] };
            }),
        );
        const user = renderScreen({
            url: "?effective=2026-01-01_2026-12-31",
        });
        expect(planNames()).toHaveLength(10);
        await user.click(screen.getByRole("button", { name: "Next" }));
        expect(planNames()).toEqual(["Plan 10"]);
        expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();

        await user.click(
            screen.getByRole("button", { name: "Clear Effective Date Range" }),
        );
        expect(planNames()).toHaveLength(10);
        expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    });

    it("returns to the last real page when the URL asks for a later one", async () => {
        renderScreen({ url: "?page=9" });
        await waitFor(() => expect(planNames()).toHaveLength(4));
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    });

    it("says a value the backend left out is not available", () => {
        const [first] = RATES_STUB;
        setRatesStub([
            {
                ...first,
                current: {
                    ...first.current!,
                    overagePerPatient: null,
                    overagePerCarer: 0,
                    updatedByName: null,
                },
            },
        ]);
        renderScreen();
        const row = screen.getByRole("row", { name: /Enterprise/ });
        expect(within(row).getAllByText("Not available")).toHaveLength(2);
        expect(row).toHaveTextContent("₦0");
    });

    it("hides Configure without write access", () => {
        renderScreen({ admin: READ_ONLY });
        expect(planNames()).toHaveLength(4);
        expect(configureButtons()).toHaveLength(0);
    });

    it("hides Configure in the empty state without write access", () => {
        setRatesStub(EMPTY_RATES_STUB);
        renderScreen({ admin: READ_ONLY });
        expect(screen.getByText("No billing records yet")).toBeVisible();
        expect(configureButtons()).toHaveLength(0);
    });

    it.each(["/billing", "/billing/some-plan"])(
        "opens %s on the platform portal only",
        path => {
            const tenant = stubAdminUser("anyone@careconnect.test");
            expect(
                resolveRouteAccess(
                    path,
                    SUPER_ADMIN.permissions,
                    SUPER_ADMIN.portal,
                ),
            ).toBe("allow");
            expect(
                resolveRouteAccess(path, tenant.permissions, tenant.portal),
            ).toBe("deny");
        },
    );
});
