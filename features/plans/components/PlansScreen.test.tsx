import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { EMPTY_PLANS, PLANS_STUB } from "@/features/plans/stubs/plans";
import type { Plan } from "@/features/plans/types";
import { buildVisibleNav } from "@/features/shell/nav";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { PlansScreen } from "./PlansScreen";

// covers: spec 0022, Figma 4604:117517 (filled), 4604:117707 (empty) and the
// create and edit sheets 4604:117765, 4604:117814 and 4604:117863

const SUPER_ADMIN = stubAdminUser("platform@careconnect.test");

function renderScreen(
    props: React.ComponentProps<typeof PlansScreen> = {},
    { admin = SUPER_ADMIN, url = "" }: { admin?: AdminUser; url?: string } = {},
) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(admin));
    render(
        <NuqsTestingAdapter hasMemory searchParams={url}>
            <TestProviders store={store}>
                <PlansScreen {...props} />
            </TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
}

const STARTER = PLANS_STUB[2];
const planOf = (id: string, changes: Partial<Plan> = {}): Plan => ({
    ...STARTER,
    id,
    name: id,
    ...changes,
});

const cards = () => screen.queryAllByRole("article");
const cardNames = () => cards().map(card => card.getAttribute("aria-label"));
const card = (name: string) => screen.getByRole("article", { name });
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const button = (name: string | RegExp) => screen.getByRole("button", { name });

describe("PlansScreen", () => {
    it("shows the figures and the four Figma cards", () => {
        renderScreen();

        expect(figure("Total plans")).toHaveTextContent(/^4$/);
        expect(figure("Active plans")).toHaveTextContent(/^3$/);
        expect(figure("Monthly recurring revenue")).toHaveTextContent(
            /^₦2,350,000$/,
        );
        expect(cardNames()).toEqual([
            "Enterprise plan",
            "Professional plan",
            "Starter plan",
            "Legacy Domiciliary plan",
        ]);

        const enterprise = card("Enterprise plan");
        for (const text of [
            "₦450,000",
            "₦4,860,000 billed annually",
            "Max active patients: 2,000",
            "Max active carers: 800",
            "Visit duration cap: 8 hrs / visit",
            "Assigned tenants: 2",
        ]) {
            expect(enterprise).toHaveTextContent(text);
        }
        expect(
            within(enterprise)
                .getAllByRole("listitem")
                .slice(4)
                .map(tag => tag.textContent),
        ).toEqual(["eMAR", "LMS", "Analytics", "IoT"]);
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    });

    it("shows only the chosen status on each tab", async () => {
        const user = renderScreen();
        await user.click(screen.getByRole("tab", { name: "Archived" }));
        expect(cardNames()).toEqual(["Legacy Domiciliary plan"]);
        await user.click(screen.getByRole("tab", { name: "Active" }));
        expect(cards()).toHaveLength(3);
    });

    it("shows the Figma empty state, which can start a plan", async () => {
        const user = renderScreen({
            initialPlans: EMPTY_PLANS,
            monthlyRevenue: 0,
        });
        expect(screen.getByText("No subscription plans yet")).toBeVisible();
        expect(figure("Monthly recurring revenue")).toHaveTextContent(/^₦0$/);
        await user.click(
            screen.getAllByRole("button", { name: "Create Plan" })[1],
        );
        expect(
            await screen.findByRole("dialog", {
                name: "Create Subscription Plan",
            }),
        ).toBeVisible();
    });

    it("creates a plan from the Archived tab and shows it first", async () => {
        const user = renderScreen({}, { url: "?tab=archived" });
        await user.click(button("Create Plan"));
        const sheet = within(await screen.findByRole("dialog"));

        const submit = sheet.getByRole("button", { name: "Create Plan" });
        expect(submit).toHaveAttribute("aria-disabled", "true");

        await user.type(sheet.getByLabelText("Plan Name"), "Growth");
        expect(
            sheet.getByRole("button", { name: "Create Plan" }),
        ).not.toHaveAttribute("aria-disabled", "true");
        await user.type(sheet.getByLabelText("Visit Duration Cap"), "0");
        await user.click(sheet.getByRole("button", { name: "Create Plan" }));
        expect(
            await sheet.findByText("Enter a whole number, 1 or more"),
        ).toBeVisible();
        expect(
            sheet.getByText("Enter the maximum active carers"),
        ).toBeVisible();

        await user.clear(sheet.getByLabelText("Visit Duration Cap"));
        await user.type(sheet.getByLabelText("Visit Duration Cap"), "1");
        await user.type(sheet.getByLabelText("Maximum Active Carers"), "50");
        await user.type(
            sheet.getByLabelText("Maximum Active Patients"),
            "1500",
        );
        await user.click(sheet.getByRole("switch", { name: "eMAR" }));
        await user.click(sheet.getByRole("button", { name: "Create Plan" }));

        await waitFor(() => expect(cardNames()[0]).toBe("Growth plan"), {
            timeout: 3000,
        });
        const created = card("Growth plan");
        expect(created).toHaveTextContent("No price yet");
        expect(created).toHaveTextContent("Max active patients: 1,500");
        expect(created).toHaveTextContent("Visit duration cap: 1 hr / visit");
        expect(within(created).getByText("eMAR")).toBeInTheDocument();
        expect(figure("Total plans")).toHaveTextContent(/^5$/);
        expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    });

    it("edits a plan, and only offers to save a real change", async () => {
        const user = renderScreen();
        await user.click(button("Edit Plan, Starter plan"));
        const sheet = within(
            await screen.findByRole("dialog", {
                name: "Edit Subscription Plan",
            }),
        );
        expect(sheet.getByLabelText("Plan Name")).toHaveValue("Starter");
        expect(sheet.getByLabelText("Maximum Active Carers")).toHaveValue(
            "100",
        );
        const save = () => sheet.getByRole("button", { name: "Save Changes" });
        const emar = sheet.getByRole("switch", { name: "eMAR" });
        expect(emar).toBeChecked();
        expect(save()).toHaveAttribute("aria-disabled", "true");

        await user.click(emar);
        expect(save()).not.toHaveAttribute("aria-disabled", "true");
        await user.click(emar);
        expect(save()).toHaveAttribute("aria-disabled", "true");

        await user.click(sheet.getByRole("switch", { name: "Training & LMS" }));
        await user.click(save());
        await waitFor(
            () =>
                expect(
                    within(card("Starter plan")).getByText("LMS"),
                ).toBeInTheDocument(),
            { timeout: 3000 },
        );
        expect(card("Starter plan")).toHaveTextContent("₦75,000");
    });

    it("drops the edits on Cancel", async () => {
        const user = renderScreen();
        await user.click(button("Edit Plan, Starter plan"));
        await user.type(await screen.findByLabelText("Plan Name"), " Two");
        await user.click(button("Cancel"));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        await user.click(button("Edit Plan, Starter plan"));
        expect(await screen.findByLabelText("Plan Name")).toHaveValue(
            "Starter",
        );
    });

    it("archives after a confirmation, and restores", async () => {
        const user = renderScreen();
        await user.click(button("Archive Plan, Enterprise plan"));
        const dialog = within(await screen.findByRole("alertdialog"));
        expect(
            dialog.getByText(/The 2 organisations on it stay on it/),
        ).toBeInTheDocument();
        await user.click(dialog.getByRole("button", { name: "Archive plan" }));
        await waitFor(
            () => expect(figure("Active plans")).toHaveTextContent(/^2$/),
            { timeout: 3000 },
        );

        await user.click(
            await screen.findByRole("button", {
                name: "Restore Plan, Enterprise plan",
            }),
        );
        await user.click(
            within(await screen.findByRole("alertdialog")).getByRole("button", {
                name: "Restore plan",
            }),
        );
        await waitFor(
            () => expect(figure("Active plans")).toHaveTextContent(/^3$/),
            { timeout: 3000 },
        );
    });

    it("never lets the last active plan be archived", () => {
        renderScreen({ initialPlans: PLANS_STUB.slice(2) });
        const archive = button("Archive Plan, Starter plan");
        expect(archive).toHaveAttribute("aria-disabled", "true");
        expect(archive).toHaveAccessibleDescription(
            "At least one plan must stay active",
        );
    });

    it("hides every write control without write access", () => {
        renderScreen(
            {},
            {
                admin: {
                    ...SUPER_ADMIN,
                    permissions: ["SUBSCRIPTION_BILLING.read"],
                },
            },
        );
        expect(cards()).toHaveLength(4);
        expect(
            screen.queryByRole("button", {
                name: /Create|Edit|Archive|Restore/,
            }),
        ).not.toBeInTheDocument();
    });

    it("opens on the platform portal only", () => {
        const tenant = stubAdminUser("anyone@careconnect.test");
        expect(
            resolveRouteAccess(
                "/plans",
                SUPER_ADMIN.permissions,
                SUPER_ADMIN.portal,
            ),
        ).toBe("allow");
        expect(
            resolveRouteAccess("/plans", tenant.permissions, tenant.portal),
        ).toBe("deny");
        expect(
            buildVisibleNav("PLATFORM", SUPER_ADMIN.permissions).map(
                entry => entry.label,
            ),
        ).toContain("Subscription Plans");
    });

    it("pages four plans at a time, and a new tab starts at page 1", async () => {
        const user = renderScreen({
            initialPlans: ["A", "B", "C", "D", "E"].map(id => planOf(id)),
        });
        expect(cards()).toHaveLength(4);
        expect(button("Previous")).toHaveAttribute("aria-disabled", "true");

        await user.click(button("Next"));
        expect(cardNames()).toEqual(["E plan"]);
        expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
        expect(button("Next")).toHaveAttribute("aria-disabled", "true");

        await user.click(screen.getByRole("tab", { name: "Active" }));
        expect(cards()).toHaveLength(4);
        expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    });

    it("falls back a page when the last card on it is archived", async () => {
        const user = renderScreen(
            { initialPlans: ["A", "B", "C", "D", "E"].map(id => planOf(id)) },
            { url: "?tab=active&page=2" },
        );
        await user.click(button("Archive Plan, E plan"));
        await user.click(
            within(await screen.findByRole("alertdialog")).getByRole("button", {
                name: "Archive plan",
            }),
        );
        await waitFor(
            () => expect(screen.getByText("Page 1 of 1")).toBeInTheDocument(),
            { timeout: 3000 },
        );
        expect(cardNames()).toEqual(["A plan", "B plan", "C plan", "D plan"]);
        // The Archive button is gone, so focus lands on the page title.
        await waitFor(() =>
            expect(screen.getByRole("heading", { level: 1 })).toHaveFocus(),
        );
    });

    it("words missing limits, prices and features", () => {
        renderScreen({
            initialPlans: [
                planOf("Open", {
                    maxPatients: null,
                    maxCarers: null,
                    visitHoursCap: null,
                    features: [],
                    annualFee: null,
                }),
                planOf("Custom plan", {
                    features: ["NEW_THING", "SUPPORT"],
                    monthlyFee: null,
                    annualFee: null,
                }),
            ],
        });

        const open = card("Open plan");
        expect(open).toHaveTextContent("Max active patients: No limit");
        expect(open).toHaveTextContent("Max active carers: No limit");
        expect(open).toHaveTextContent("Visit duration cap: No limit");
        expect(within(open).getByText("None")).toBeInTheDocument();
        expect(open).toHaveTextContent("No annual price");

        // The name already ends in "plan", so the word is not repeated.
        const custom = card("Custom plan");
        expect(custom).toHaveTextContent("No price yet");
        expect(custom).toHaveTextContent("Set under billing rates");
        expect(
            within(custom)
                .getAllByRole("listitem")
                .slice(4)
                .map(tag => tag.textContent),
        ).toEqual(["Support", "New thing"]);
    });

    it.each([
        ["archived", "ACTIVE", "No archived plans"],
        ["active", "ARCHIVED", "No active plans"],
    ] as const)("says so when the %s tab is empty", (tab, status, title) => {
        renderScreen(
            { initialPlans: [planOf("Only", { status })] },
            { url: `?tab=${tab}` },
        );
        expect(cards()).toHaveLength(0);
        expect(screen.getByText(title)).toBeInTheDocument();
        expect(
            screen.queryByText("No subscription plans yet"),
        ).not.toBeInTheDocument();
    });

    it("shows a revenue the backend cannot give as not available", () => {
        renderScreen({ monthlyRevenue: null });
        expect(figure("Monthly recurring revenue")).toHaveTextContent(
            "Not available",
        );
    });

    it.each([
        [0, "No organisation is on it."],
        [1, "The organisation on it stays on it."],
        [2, "The 2 organisations on it stay on it."],
    ])(
        "words the archive dialog for %i organisations",
        async (assignedTenants, words) => {
            const user = renderScreen({
                initialPlans: [planOf("A", { assignedTenants }), planOf("B")],
            });
            await user.click(button("Archive Plan, A plan"));
            expect(await screen.findByRole("alertdialog")).toHaveTextContent(
                words,
            );
        },
    );
});
