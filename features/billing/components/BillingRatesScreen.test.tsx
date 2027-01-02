import { screen, waitFor, within } from "@testing-library/react";
import { format, parseISO } from "date-fns";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { resolveRouteAccess } from "@/features/permissions/routes";
import type { Permission } from "@/features/permissions/types";
import { renderTenants } from "@/features/tenants/components/tenants.test-utils";
import type { RateInput } from "@/features/billing/types";
import { toIsoDate } from "@/lib/format";
import { seedBillingRates } from "@/mocks/fixtures/billingRates";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { BillingRatesScreen } from "./BillingRatesScreen";

// covers: spec 0025, Figma 4604:120257 (filled), 4604:120357 (empty) and the
// configure dialog 4604:120707 and 4604:120757

const SUPER_ADMIN = stubAdminUser("platform@careconnect.test");
const READ_ONLY: Permission[] = ["SUBSCRIPTION_BILLING.read"];
const RATES_URL = "*/api/v1/admin/sys/billing-rates";

const settled = () =>
    waitFor(() =>
        expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
    );

/** Renders the page on the mock API, and waits for the reads. */
async function renderScreen({
    permissions,
    url = "",
}: { permissions?: Permission[]; url?: string } = {}) {
    const user = await renderTenants(<BillingRatesScreen />, {
        search: url,
        permissions,
    });
    await settled();
    return user;
}
const noRates = () => {
    getMockStore().billingRates = [];
};

const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const planNames = () =>
    screen.getAllByRole("link").map(link => link.textContent);
const configureButtons = () =>
    screen.queryAllByRole("button", { name: "Configure Billing Rate" });

describe("BillingRatesScreen", () => {
    it("shows the figures and each plan's rate, linked to its detail", async () => {
        await renderScreen();

        expect(figure("Configured plans")).toHaveTextContent(/^4$/);
        expect(figure("Scheduled changes")).toHaveTextContent(/^1$/);
        expect(figure("Affected tenants")).toHaveTextContent(/^2$/);
        expect(
            screen.getByText("On plans with a scheduled change"),
        ).toBeVisible();
        expect(planNames()).toEqual([
            "Enterprise",
            "Professional",
            "Starter",
            "Legacy Domiciliary Archived",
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
        ).toHaveAttribute("href", `/billing/stub-plan-professional`);
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    });

    it("greys out Configure, with the reason, once every plan has a rate", async () => {
        await renderScreen();
        const [configure] = configureButtons();
        expect(configure).toHaveAttribute("aria-disabled", "true");
        expect(configure).toHaveAccessibleDescription(
            "Every plan has a rate. Open a plan to update it.",
        );
    });

    it("filters by effective date from the URL, both ends included", async () => {
        const user = await renderScreen({
            url: "?effective=2026-11-16_2026-12-18",
        });
        expect(planNames()).toEqual(["Professional", "Starter"]);
        await user.click(
            screen.getByRole("button", { name: "Clear Effective Date Range" }),
        );
        expect(planNames()).toHaveLength(4);
    });

    it("says when no rate falls in the chosen dates", async () => {
        await renderScreen({ url: "?effective=2020-01-01_2020-01-31" });
        expect(screen.queryAllByRole("link")).toHaveLength(0);
        expect(
            screen.queryByText("No billing records yet"),
        ).not.toBeInTheDocument();
        expect(figure("Configured plans")).toHaveTextContent(/^4$/);
    });

    it("configures a first rate from the empty state", async () => {
        noRates();
        const user = await renderScreen();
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
        ).toEqual([
            "Enterprise",
            "Professional",
            "Legacy Domiciliary (Archived)",
        ]);
    });

    // covers: AC-10, AC-16
    it("lists all four prices of a first rate that starts today, and keeps the plan when the answer is lost", async () => {
        noRates();
        const user = await renderScreen();
        const sent = vi.fn();
        server.use(
            http.post(`${RATES_URL}/:planId`, async ({ request }) => {
                sent();
                const input = (await request.json()) as RateInput;
                getMockStore().billingRates = [
                    {
                        ...seedBillingRates()[0],
                        ...input,
                        id: "mine",
                        planId: "stub-plan-starter",
                    },
                ];
                return HttpResponse.json({}, { status: 500 });
            }),
        );
        await user.click(configureButtons()[1]);
        const dialog = within(
            await screen.findByRole("dialog", {
                name: "Configure Billing Rate",
            }),
        );
        await user.click(dialog.getByRole("combobox", { name: /Plan/ }));
        await user.click(
            await screen.findByRole("option", { name: "Starter" }),
        );
        await user.type(dialog.getByLabelText("Monthly Fee"), "75000");
        await user.type(dialog.getByLabelText("Annual Fee"), "810000");
        await user.type(dialog.getByLabelText("Overage per Patient"), "650");
        await user.type(dialog.getByLabelText("Overage per Carer"), "0");
        await user.click(
            dialog.getByRole("button", { name: /^Effective Date/ }),
        );
        const today = format(parseISO(toIsoDate(new Date())), "d MMMM yyyy");
        await user.click(
            await screen.findByRole("button", {
                name: new RegExp(`\\b${today}`),
            }),
        );
        const save = () =>
            user.click(
                dialog.getByRole("button", { name: "Configure Billing Rate" }),
            );
        await save();

        const question = within(
            await screen.findByRole("alertdialog", {
                name: "Start this price today?",
            }),
        );
        expect(
            question.getByText(/^1 organisation is on this plan\./),
        ).toBeVisible();
        expect(
            question.getAllByRole("listitem").map(item => item.textContent),
        ).toEqual([
            "Monthly fee: ₦75,000",
            "Annual fee: ₦810,000",
            "Overage per patient: ₦650",
            "Overage per carer: ₦0",
        ]);
        await user.click(question.getByRole("button", { name: "Start today" }));

        // Saved with its answer lost: the plan has a rate now, yet stays chosen.
        await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
        await waitFor(() =>
            expect(
                dialog.getByRole("button", { name: "Cancel" }),
            ).toBeEnabled(),
        );
        expect(
            dialog.getByRole("combobox", { name: /Plan/ }),
        ).toHaveTextContent("Starter");
        await save();
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(sent).toHaveBeenCalledTimes(1);
    });

    // covers: AC-12
    it("shows the rates without Archived marks when the plans cannot be read", async () => {
        server.use(
            http.get("*/api/v1/admin/sys/plans", () =>
                HttpResponse.json({}, { status: 403 }),
            ),
        );
        await renderScreen();
        expect(planNames()).toHaveLength(4);
        expect(screen.queryByText("Archived")).not.toBeInTheDocument();
    });

    // covers: AC-2
    it("pages ten plans at a time, and a filter falls back to page 1", async () => {
        const store = getMockStore();
        const rate = store.billingRates[0];
        const plan = store.plans[0];
        const ids = Array.from({ length: 11 }, (_, i) => i);
        store.plans = ids.map(i => ({
            ...plan,
            id: `p${i}`,
            name: `Plan ${i}`,
        }));
        store.billingRates = ids.map(i => ({
            ...rate,
            id: `r${i}`,
            planId: `p${i}`,
            effectiveDate: i === 10 ? "2026-06-01" : "2026-01-01",
        }));
        const user = await renderScreen({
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
        await renderScreen({ url: "?page=9" });
        await waitFor(() => expect(planNames()).toHaveLength(4));
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    });

    it("says a value the backend left out is not available", async () => {
        const store = getMockStore();
        store.billingRates = [
            {
                ...store.billingRates[0],
                overagePerPatient: null,
                overagePerCarer: 0,
                updatedByName: null,
            },
        ];
        await renderScreen();
        const row = screen.getByRole("row", { name: /Enterprise/ });
        expect(within(row).getAllByText("Not available")).toHaveLength(2);
        expect(row).toHaveTextContent("₦0");
    });

    it("hides Configure without write access", async () => {
        await renderScreen({ permissions: READ_ONLY });
        expect(planNames()).toHaveLength(4);
        expect(configureButtons()).toHaveLength(0);
    });

    it("hides Configure in the empty state without write access", async () => {
        noRates();
        await renderScreen({ permissions: READ_ONLY });
        expect(screen.getByText("No billing records yet")).toBeVisible();
        expect(configureButtons()).toHaveLength(0);
    });

    it("reads every page of rates", async () => {
        const [rate] = getMockStore().billingRates;
        const asked: string[] = [];
        server.use(
            http.get(RATES_URL, ({ request }) => {
                const query = new URL(request.url).searchParams;
                const page = Number(query.get("page"));
                const active = query.get("status") === "ACTIVE";
                asked.push(`${query.get("status")} ${page}`);
                return HttpResponse.json({
                    items: active
                        ? [
                              {
                                  ...rate,
                                  id: `r${page}`,
                                  planId: `p${page}`,
                                  planName: `Plan ${page}`,
                              },
                          ]
                        : [],
                    page,
                    size: 1,
                    totalItems: active ? 2 : 0,
                    totalPages: active ? 2 : 0,
                });
            }),
        );
        await renderScreen();
        expect(planNames()).toEqual(["Plan 0", "Plan 1"]);
        expect(asked.toSorted()).toEqual([
            "ACTIVE 0",
            "ACTIVE 1",
            "SCHEDULED 0",
        ]);
    });

    it("offers a retry when the rates cannot be read, and blocks Configure", async () => {
        server.use(
            http.get(RATES_URL, () =>
                HttpResponse.json(
                    { error: "OOPS", message: "Down" },
                    { status: 400 },
                ),
            ),
        );
        const user = await renderScreen();
        expect(configureButtons()[0]).toHaveAccessibleDescription(
            "The plans could not be loaded. Reload the page to try again.",
        );
        expect(screen.queryByText("No billing records yet")).toBeNull();
        server.resetHandlers();
        await user.click(
            screen.getByRole("button", { name: /retry|try again/i }),
        );
        await waitFor(() => expect(planNames()).toHaveLength(4));
    });

    it("says access is denied when the API refuses", async () => {
        const denied = () =>
            HttpResponse.json(
                { error: "PERMISSION_DENIED", message: "No" },
                { status: 403 },
            );
        server.use(http.get(RATES_URL, denied));
        await renderScreen();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: /Effective Date Range/ }),
        ).not.toBeInTheDocument();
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
